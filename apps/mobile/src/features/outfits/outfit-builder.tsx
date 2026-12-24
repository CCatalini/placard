import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { OptionGroup } from '@/components/option-group';
import { TextField } from '@/components/text-field';
import type { Garment } from '@/features/garments/garments';
import { track } from '@/lib/analytics';
import { colors, fonts } from '@/lib/theme';

import {
  AiOutfitsError,
  type AiProblem,
  buildOutfitsWithAi,
  type MoreOutfits,
  useAiStatus,
  useRefreshAiStatus,
} from './ai';
import { DirectionForm } from './direction-form';
import { isSameOutfit, type SavedLooks, useLikeLook, useRecordLooks, useSaveLook } from './looks';
import {
  DAILY_AI_OUTFITS,
  describeRequest,
  getUsualWeather,
  MAX_PROMPT_LENGTH,
  OCCASIONS,
  type OutfitRequest,
  WEATHERS,
} from './options';
import { OutfitCard } from './outfit-card';
import { canBuildOutfit, type Outfit } from './rules';

type Props = {
  garments: Garment[];
  today: string;
  /** Garment that has to be in every outfit. */
  fixed: Garment | undefined;
  onClearFixed: () => void;
  /** null when outfits can't be saved. */
  saved: SavedLooks | null;
  /** Opens the way to build outfits by hand, offered when the AI can't help. */
  onBuildManually?: () => void;
};

/** An outfit on screen, with the request that it answers. */
type Suggestion = Outfit<Garment> & { request: OutfitRequest };

const PROBLEM_MESSAGES: Record<AiProblem, string> = {
  daily_limit: `Ya usaste tus ${DAILY_AI_OUTFITS} pedidos de hoy. Mañana tenés más.`,
  rate_limited:
    'La IA llegó al límite del plan gratis de Google. Probá en un minuto; si sigue igual, mañana se renueva. Este intento no te cuenta.',
  timeout: 'La IA tardó demasiado en contestar. Probá de nuevo: este intento no te cuenta.',
  no_result:
    'No encontré outfits que cumplan con lo que pediste. Probá pedirlo de otra manera: este intento no te cuenta.',
  unavailable: 'La IA no pudo contestar. Probá de nuevo en un rato: este intento no te cuenta.',
};

/** Outfits chosen by the AI: three for what she asks, and two more for each direction she gives. */
export function OutfitBuilder({
  garments,
  today,
  fixed,
  onClearFixed,
  saved,
  onBuildManually,
}: Props) {
  const [request, setRequest] = useState<OutfitRequest>({
    occasion: 'uni',
    weather: getUsualWeather(today),
    isRainy: false,
    prompt: null,
  });
  const status = useAiStatus();
  const refreshStatus = useRefreshAiStatus();
  /** Every outfit shown for the request, oldest first. null while choosing it. */
  const [shown, setShown] = useState<Suggestion[] | null>(null);
  const [lookIds, setLookIds] = useState<ReadonlyMap<Suggestion, string>>(new Map());
  const [isThinking, setIsThinking] = useState(false);
  /** Why the last request gave no outfits. */
  const [problem, setProblem] = useState<AiProblem | null>(null);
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

  const manualButton = onBuildManually && (
    <Button label="Armarlo yo" variant="secondary" onPress={onBuildManually} />
  );

  if (status.isPending) return <ActivityIndicator color={colors.cherry} />;
  if (!status.data?.available) {
    return (
      <>
        <EmptyState
          icon="sparkles-outline"
          title="La IA no está disponible"
          text="No me pude conectar con la IA para armarte outfits. Probá de nuevo en un rato."
        />
        <Button
          label="Probar de nuevo"
          isLoading={status.isFetching}
          onPress={() => status.refetch()}
        />
        {manualButton}
      </>
    );
  }

  const { remaining } = status.data;
  const isOutOfRequests = remaining === 0;

  /** more is null for the first ones. */
  async function build(previous: Suggestion[], more: MoreOutfits | null) {
    const round = ++latestRound.current;
    const asked = { ...request, prompt: request.prompt?.trim() || null };
    setProblem(null);
    setIsThinking(true);
    setShown(previous);
    try {
      const outfits = await buildOutfitsWithAi(garments, asked, {
        fixedId,
        shown: previous,
        more,
      });
      if (round !== latestRound.current) return;
      const suggestions = outfits.map((outfit) => ({ ...outfit, request: asked }));
      setShown([...previous, ...suggestions]);
      track('outfits_built', { source: 'ai', count: suggestions.length });
      if (saved) void record(suggestions, asked);
    } catch (error) {
      if (round !== latestRound.current) return;
      setProblem(error instanceof AiOutfitsError ? error.problem : 'unavailable');
    } finally {
      if (round === latestRound.current) setIsThinking(false);
      void refreshStatus();
    }
  }

  function changeRequest() {
    // Whatever the AI is still working on is no longer wanted.
    latestRound.current++;
    setIsThinking(false);
    setProblem(null);
    setShown(null);
  }

  async function record(outfits: Suggestion[], asked: OutfitRequest) {
    try {
      const ids = await recordLooks.mutateAsync({
        request: asked,
        source: 'ai',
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
        <View style={styles.prompt}>
          <TextField
            label="¿Qué tenés ganas de ponerte? (opcional)"
            placeholder="Algo cómodo, sin jean…"
            value={request.prompt ?? ''}
            onChangeText={(prompt) => setRequest({ ...request, prompt })}
            maxLength={MAX_PROMPT_LENGTH}
            autoCorrect
            spellCheck
          />
          <Text style={styles.hint}>La IA es de Google. No escribas datos personales.</Text>
        </View>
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
        <Button
          label="Armar 3 outfits"
          disabled={isOutOfRequests}
          onPress={() => build([], null)}
        />
        <RequestsLeft remaining={remaining} />
        {isOutOfRequests && manualButton}
      </View>
    );
  }

  return (
    <>
      <View style={styles.request}>
        <Text style={styles.text}>
          {describeRequest({ ...request, prompt: request.prompt?.trim() || null })}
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
      {problem && (
        <Text role="alert" style={styles.end}>
          {PROBLEM_MESSAGES[problem]}
        </Text>
      )}
      {isThinking && (
        <View role="status" style={styles.thinking}>
          <ActivityIndicator color={colors.cherry} />
          <Text style={styles.end}>Buscando combinaciones en tu placard…</Text>
        </View>
      )}
      {shown.length > 0 ? (
        // Hidden and not removed, to keep what she wrote if the AI fails.
        <View style={[styles.more, isThinking && styles.hidden]}>
          <DirectionForm
            // Starts blank after each round.
            key={shown.length}
            garments={garments}
            today={today}
            disabled={isOutOfRequests}
            onSubmit={(more) => build(shown, more)}
          />
          {!problem && <RequestsLeft remaining={remaining} />}
        </View>
      ) : (
        !isThinking && (
          <Button
            label="Probar de nuevo"
            disabled={isOutOfRequests}
            onPress={() => build([], null)}
          />
        )
      )}
      {!isThinking && (problem || isOutOfRequests) && manualButton}
    </>
  );
}

function RequestsLeft({ remaining }: { remaining: number | null }) {
  if (remaining === null) return null;
  return (
    <Text style={[styles.hint, styles.centered]}>
      {remaining === 0
        ? `Ya usaste tus ${DAILY_AI_OUTFITS} pedidos de hoy. Mañana tenés más.`
        : `Te ${remaining === 1 ? 'queda 1 pedido' : `quedan ${remaining} pedidos`} de ${DAILY_AI_OUTFITS} para hoy.`}
    </Text>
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
    else saveLook.mutate({ request: outfit.request, source: 'ai', garmentIds });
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
  centered: { textAlign: 'center' },
  more: { gap: 12 },
  hidden: { display: 'none' },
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
