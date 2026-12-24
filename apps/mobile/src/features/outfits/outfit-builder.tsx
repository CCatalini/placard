import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { OptionGroup } from '@/components/option-group';
import { TextField } from '@/components/text-field';
import type { Garment } from '@/features/garments/garments';
import { track } from '@/lib/analytics';
import { colors, fonts } from '@/lib/theme';

import { buildOutfitsWithAi, useIsAiAvailable } from './ai';
import { isSameOutfit, type SavedLooks, useLikeLook, useRecordLooks, useSaveLook } from './looks';
import {
  describeRequest,
  getUsualWeather,
  MAX_PROMPT_LENGTH,
  OCCASIONS,
  type OutfitRequest,
  type Source,
  SOURCES,
  WEATHERS,
} from './options';
import { OutfitCard } from './outfit-card';
import { buildOutfits, canBuildOutfit, type Outfit, OUTFITS_PER_ROUND } from './rules';

type Props = {
  garments: Garment[];
  today: string;
  /** Garment that has to be in every outfit. */
  fixed: Garment | undefined;
  onClearFixed: () => void;
  /** null when outfits can't be saved. */
  saved: SavedLooks | null;
};

/** An outfit on screen. The request is what its builder took into account. */
type Suggestion = Outfit<Garment> & { source: Source; request: OutfitRequest };

export function OutfitBuilder({ garments, today, fixed, onClearFixed, saved }: Props) {
  const [request, setRequest] = useState<OutfitRequest>({
    occasion: 'uni',
    weather: getUsualWeather(today),
    isRainy: false,
    prompt: null,
  });
  const isAiAvailable = useIsAiAvailable();
  const [preferredSource, setPreferredSource] = useState<Source>('ai');
  const source = isAiAvailable ? preferredSource : 'rules';
  /** Every outfit shown for the request, oldest first. null while choosing it. */
  const [shown, setShown] = useState<Suggestion[] | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [lookIds, setLookIds] = useState<ReadonlyMap<Suggestion, string>>(new Map());
  const [isThinking, setIsThinking] = useState(false);
  /** Why the last ones were built with the rules, when she had asked for AI. */
  const [aiProblem, setAiProblem] = useState<'unavailable' | 'empty' | null>(null);
  /** To ignore an answer of the AI that arrives after changing the request. */
  const latestRound = useRef(0);
  const recordLooks = useRecordLooks();
  const fixedId = fixed?.id ?? null;

  if (!canBuildOutfit(garments, fixedId)) {
    return (
      <>
        <EmptyState
          icon="sparkles-outline"
          title="Faltan prendas"
          text={
            fixed
              ? `Para armar un outfit con «${fixed.title}» necesito al menos una prenda de arriba y una de abajo.`
              : 'Para armarte un outfit necesito al menos un vestido, o una prenda de arriba y una de abajo.'
          }
        />
        {fixed && (
          <Button label="Armar sin esa prenda" variant="secondary" onPress={onClearFixed} />
        )}
      </>
    );
  }

  async function showMore(previous: Suggestion[]) {
    const round = ++latestRound.current;
    setAiProblem(null);
    if (source === 'ai') {
      setShown(previous);
      setIsThinking(true);
      try {
        const asked = { ...request, prompt: request.prompt?.trim() || null };
        const outfits = await buildOutfitsWithAi(garments, asked, { fixedId, shown: previous });
        if (round !== latestRound.current) return;
        if (outfits.length > 0) {
          add(previous, outfits, 'ai', asked);
          setHasMore(true);
          return;
        }
        setAiProblem('empty');
      } catch {
        // No connection, no quota left or a bad answer: the rules always work.
        if (round !== latestRound.current) return;
        setAiProblem('unavailable');
      } finally {
        if (round === latestRound.current) setIsThinking(false);
      }
    }
    const outfits = buildOutfits(garments, request, { today, fixedId, shown: previous });
    add(previous, outfits, 'rules', { ...request, prompt: null });
    setHasMore(outfits.length === OUTFITS_PER_ROUND);
  }

  function add(
    previous: Suggestion[],
    outfits: Outfit<Garment>[],
    builtBy: Source,
    asked: OutfitRequest,
  ) {
    const suggestions = outfits.map((outfit) => ({ ...outfit, source: builtBy, request: asked }));
    setShown([...previous, ...suggestions]);
    track('outfits_built', { source: builtBy, count: suggestions.length });
    if (saved && suggestions.length > 0) void record(suggestions, builtBy, asked);
  }

  function changeRequest() {
    // Whatever the AI is still working on is no longer wanted.
    latestRound.current++;
    setIsThinking(false);
    setShown(null);
  }

  async function record(outfits: Suggestion[], builtBy: Source, asked: OutfitRequest) {
    try {
      const ids = await recordLooks.mutateAsync({
        request: asked,
        source: builtBy,
        outfits: outfits.map((outfit) => outfit.garments.map(({ id }) => id)),
      });
      setLookIds((current) => {
        const next = new Map(current);
        outfits.forEach((outfit, index) => next.set(outfit, ids[index]!));
        return next;
      });
    } catch {
      // The outfits are useful anyway. Saving one stores it again.
    }
  }

  if (!shown) {
    return (
      <View style={styles.form}>
        {fixed && (
          <View style={styles.fixed}>
            <Text style={styles.text}>Con «{fixed.title}»</Text>
            <Button label="Quitar" variant="link" onPress={onClearFixed} />
          </View>
        )}
        <OptionGroup
          label="¿Para qué?"
          options={OCCASIONS}
          selected={[request.occasion]}
          onToggle={(occasion) => setRequest({ ...request, occasion })}
        />
        <OptionGroup
          label="¿Cómo está el clima?"
          options={WEATHERS}
          selected={[request.weather]}
          onToggle={(weather) => setRequest({ ...request, weather })}
        />
        <OptionGroup
          label="¿Llueve?"
          options={[{ value: 'rain', label: 'Sí, llueve' }]}
          selected={request.isRainy ? ['rain'] : []}
          onToggle={() => setRequest({ ...request, isRainy: !request.isRainy })}
          multiple
        />
        {isAiAvailable && (
          <OptionGroup
            label="¿Cómo los armo?"
            options={SOURCES}
            selected={[source]}
            onToggle={setPreferredSource}
          />
        )}
        {source === 'ai' && (
          <View style={styles.prompt}>
            <TextField
              label="¿Querés algo en especial? (opcional)"
              placeholder="Algo cómodo, sin jean…"
              value={request.prompt ?? ''}
              onChangeText={(prompt) => setRequest({ ...request, prompt })}
              maxLength={MAX_PROMPT_LENGTH}
              autoCorrect
              spellCheck
            />
            <Text style={styles.hint}>La IA es de Google. No escribas datos personales.</Text>
          </View>
        )}
        <Button label="Armar outfits" onPress={() => showMore([])} />
      </View>
    );
  }

  return (
    <>
      <View style={styles.request}>
        <Text style={styles.text}>
          {describeRequest({
            ...request,
            prompt: source === 'ai' ? request.prompt?.trim() || null : null,
          })}
          {fixed && ` · Con «${fixed.title}»`}
        </Text>
        <Button label="Cambiar" variant="link" onPress={changeRequest} />
      </View>
      {shown.map((outfit, index) => (
        <SuggestedOutfit
          key={outfit.garments.map(({ id }) => id).join()}
          title={`Outfit ${index + 1}`}
          outfit={outfit}
          // The usage changes while the outfit is on screen.
          garments={outfit.garments.flatMap(
            ({ id }) => garments.find((garment) => garment.id === id) ?? [],
          )}
          today={today}
          saved={saved}
          lookId={lookIds.get(outfit)}
          isRecording={recordLooks.isPending && !lookIds.has(outfit)}
        />
      ))}
      {aiProblem && (
        <Text role="status" style={styles.end}>
          {aiProblem === 'empty'
            ? 'La IA no encontró más combinaciones, así que sigo sin ella.'
            : 'La IA no está disponible ahora, así que sigo sin ella.'}
          {request.prompt?.trim() && ' No puedo tener en cuenta lo que escribiste.'}
        </Text>
      )}
      {isThinking ? (
        <View role="status" style={styles.thinking}>
          <ActivityIndicator color={colors.cherry} />
          <Text style={styles.end}>Buscando combinaciones en tu placard…</Text>
        </View>
      ) : hasMore ? (
        <Button label="Armame otros" variant="secondary" onPress={() => showMore(shown)} />
      ) : (
        <Text role="status" style={styles.end}>
          Estos son todos los que puedo armar con lo que elegiste. Probá con otra ocasión o cargá
          más prendas.
        </Text>
      )}
    </>
  );
}

type SuggestedOutfitProps = {
  title: string;
  outfit: Suggestion;
  garments: Garment[];
  today: string;
  saved: SavedLooks | null;
  /** Missing until it is stored, or if that failed. */
  lookId: string | undefined;
  isRecording: boolean;
};

function SuggestedOutfit({
  title,
  outfit,
  garments,
  today,
  saved,
  lookId,
  isRecording,
}: SuggestedOutfitProps) {
  const saveLook = useSaveLook();
  const likeLook = useLikeLook();
  const garmentIds = garments.map(({ id }) => id);
  const savedLook = saved?.looks.find((look) => isSameOutfit(look.garmentIds, garmentIds));
  const likeId = lookId ?? savedLook?.id;
  const isLiked = savedLook && savedLook.id === likeId ? savedLook.liked : (likeLook.data ?? false);

  // Every garment was deleted while the outfit was on screen.
  if (garments.length === 0) return null;

  function toggleSaved() {
    if (savedLook) saveLook.mutate({ id: savedLook.id, saved: false });
    else if (lookId) saveLook.mutate({ id: lookId, saved: true });
    else saveLook.mutate({ request: outfit.request, source: outfit.source, garmentIds });
  }

  return (
    <OutfitCard
      title={title}
      garments={garments}
      today={today}
      lookId={lookId ?? savedLook?.id}
      reason={outfit.reason}
      notes={outfit.notes}
      save={
        saved
          ? {
              isSaved: savedLook !== undefined,
              isPending: saveLook.isPending || isRecording,
              isError: saveLook.isError,
              onToggle: toggleSaved,
            }
          : undefined
      }
      like={
        saved?.canLike && likeId
          ? {
              isLiked,
              isPending: likeLook.isPending,
              isError: likeLook.isError,
              onToggle: () => likeLook.mutate({ id: likeId, liked: !isLiked }),
            }
          : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  form: { width: '100%', maxWidth: 400, gap: 20 },
  fixed: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    borderRadius: 16,
    backgroundColor: colors.pink,
  },
  prompt: { gap: 6 },
  hint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.wine },
  thinking: { gap: 10, paddingVertical: 24 },
  request: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  text: {
    flexShrink: 1,
    fontFamily: fonts.bodyStrong,
    fontSize: 15,
    lineHeight: 22,
    color: colors.wine,
  },
  end: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    color: colors.wine,
  },
});
