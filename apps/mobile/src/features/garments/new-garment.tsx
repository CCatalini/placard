import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { Button } from '@/components/button';
import { PhotoFramer } from '@/components/photo-framer';
import { useSession } from '@/features/auth/session';
import { FRAME_ASPECT_RATIO, type Framing, getCropRect, INITIAL_FRAMING } from '@/lib/photo/crop';
import { framePhoto } from '@/lib/photo/process-photo';
import type { PhotoIssue } from '@/lib/photo/quality';
import type { Cutout, PreparedPhoto, ProcessedPhoto } from '@/lib/photo/types';
import { colors, fonts } from '@/lib/theme';
import { useBlobUrl } from '@/lib/use-blob-url';

import type { GarmentAnalysis } from './analysis';
import { findDuplicate } from './duplicates';
import { GarmentDetailsForm } from './garment-details-form';
import {
  type Garment,
  type GarmentDetails,
  isGarmentLimitError,
  useCreateGarment,
  useGarmentEmbeddings,
  useGarments,
} from './garments';
import { LIMIT_MESSAGE } from './options';
import type { QueuedPhoto, SourcePhoto } from './photo-queue';

const ISSUE_MESSAGES: Record<PhotoIssue, string> = {
  'not-a-garment':
    'No veo una prenda en la foto. Fijate que se vea entera y que no haya otras cosas.',
  'several-garments': 'Veo más de una prenda. Sacale la foto a una sola, así la reconozco bien.',
  'cut-off': 'Quedó cortada. Alejate un poco para que se vea entera.',
  blurry: 'Salió un poco movida o fuera de foco. Apoyá bien el celu y probá de nuevo.',
  dark: 'Quedó oscura. Acercate a una ventana o prendé la luz.',
  overexposed: 'Tiene demasiada luz y se pierden los detalles. Probá sin sol directo.',
};

type Props = {
  photo: QueuedPhoto;
  /** Whether there are more photos after this one. */
  hasNext: boolean;
  onRetake: () => void;
  /** Sends the photo to the AI, once the user says that it does show a garment. */
  onAnalyze: (prepared: PreparedPhoto) => void;
  /** The garment was saved, or the user doesn't want it. */
  onDone: () => void;
};

/** Takes one photo to a saved garment: warnings, then its details to confirm. */
export function NewGarment({ photo, hasNext, onRetake, onAnalyze, onDone }: Props) {
  const { source, prepared, analysis } = photo;
  const [accepted, setAccepted] = useState<PhotoIssue[]>([]);
  const [isManual, setIsManual] = useState(false);

  if (prepared === undefined) {
    return <Waiting uri={source.uri} text="Preparando la foto…" />;
  }
  if (prepared === null) {
    return (
      <>
        <Title text="No pude abrir esta foto" />
        <View style={styles.actions}>
          <Button label="Sacar otra" onPress={onRetake} />
          {hasNext && <Button label="Saltear esta" variant="secondary" onPress={onDone} />}
        </View>
      </>
    );
  }

  const issues = [...new Set([...prepared.issues, ...(analysis?.issues ?? [])])];
  const pending = issues.filter((issue) => !accepted.includes(issue));
  // The AI may find something once the user is already filling in the details.
  if (pending.length > 0 && !isManual) {
    return (
      <>
        <Title text="¿La sacamos de nuevo?" />
        <BlobImage blob={prepared.framed.thumb} label="Tu foto" />
        <View style={styles.notice}>
          {pending.map((issue) => (
            <Text key={issue} style={styles.text}>
              {ISSUE_MESSAGES[issue]}
            </Text>
          ))}
        </View>
        <View style={styles.actions}>
          <Button label="Sacar otra" onPress={onRetake} />
          <Button
            label="Usar igual"
            variant="secondary"
            onPress={() => {
              setAccepted(issues);
              if (pending.includes('not-a-garment') && analysis === undefined) onAnalyze(prepared);
            }}
          />
          {hasNext && <Button label="Saltear esta" variant="link" onPress={onDone} />}
        </View>
      </>
    );
  }

  if (analysis === undefined && !isManual) {
    return (
      <>
        <Waiting blob={(prepared.cutouts[0] ?? prepared.framed).thumb} text="Mirando cómo es…" />
        <Button label="Completar yo" variant="link" onPress={() => setIsManual(true)} />
      </>
    );
  }

  return (
    <ConfirmGarment
      source={source}
      prepared={prepared}
      analysis={isManual ? null : (analysis ?? null)}
      warnings={accepted}
      hasNext={hasNext}
      onDone={onDone}
    />
  );
}

type ConfirmProps = Pick<Props, 'hasNext' | 'onDone'> & {
  source: SourcePhoto;
  prepared: PreparedPhoto;
  analysis: GarmentAnalysis | null;
  warnings: PhotoIssue[];
};

function ConfirmGarment({ source, prepared, analysis, warnings, hasNext, onDone }: ConfirmProps) {
  const { session } = useSession();
  const createGarment = useCreateGarment(session?.user.id ?? '');
  const { cutouts, framed } = prepared;
  const [cutout, setCutout] = useState<Cutout | null>(cutouts[0] ?? null);
  const otherCutout = cutouts.find((item) => item !== cutout);
  const [photo, setPhoto] = useState<ProcessedPhoto>(cutout ?? framed);
  const [isFraming, setIsFraming] = useState(false);
  // The AI looked at the first garment.
  const suggestion = cutout === (cutouts[0] ?? null) ? (analysis?.details ?? null) : null;
  const duplicate = useDuplicate(cutout);

  if (isFraming) {
    return (
      <ManualFraming
        source={source}
        onCancel={() => setIsFraming(false)}
        onDone={(framedByHand) => {
          setPhoto(framedByHand);
          setIsFraming(false);
        }}
      />
    );
  }

  const save = (details: GarmentDetails) =>
    createGarment.mutate(
      {
        details,
        photo,
        extras: {
          embedding: cutout?.embedding ?? null,
          ai_details: suggestion,
          photo_warnings: warnings,
        },
      },
      { onSuccess: onDone },
    );

  return (
    <>
      <Title text={suggestion ? '¿Está bien así?' : 'Contanos cómo es'} />
      <BlobImage blob={photo.thumb} label="Tu foto, como se va a ver en el placard" />
      <View style={styles.photoActions}>
        {cutout && (
          <Button
            label={photo === cutout ? 'Dejar el fondo' : 'Sacar el fondo'}
            variant="link"
            onPress={() => setPhoto(photo === cutout ? framed : cutout)}
          />
        )}
        {otherCutout && (
          <Button
            label="Es la otra prenda"
            variant="link"
            onPress={() => {
              setCutout(otherCutout);
              setPhoto(otherCutout);
            }}
          />
        )}
        <Button label="Acomodar a mano" variant="link" onPress={() => setIsFraming(true)} />
      </View>
      {duplicate && <DuplicateNotice garment={duplicate} onSkip={onDone} />}
      {suggestion && (
        <Text style={[styles.text, styles.centered]}>
          Completé los datos mirando la foto. Cambiá lo que no vaya.
        </Text>
      )}
      <GarmentDetailsForm
        // The details of one garment don't fit the other.
        key={cutouts.findIndex((item) => item === cutout)}
        initialDetails={{
          ...suggestion,
          color_name: suggestion?.color_name ?? cutout?.color?.name ?? null,
          color_hex: cutout?.color?.hex ?? null,
        }}
        submitLabel={hasNext ? 'Guardar y seguir' : 'Guardar prenda'}
        isSaving={createGarment.isPending}
        error={
          isGarmentLimitError(createGarment.error)
            ? LIMIT_MESSAGE
            : createGarment.isError
              ? 'No pude guardar la prenda. Fijate la conexión y probá de nuevo.'
              : null
        }
        onSubmit={save}
      />
      {hasNext && !createGarment.isPending && (
        <Button label="Saltear esta" variant="link" onPress={onDone} />
      )}
    </>
  );
}

function useDuplicate(cutout: Cutout | null): Garment | null {
  const { data: garments = [] } = useGarments();
  const { data: embeddings = {} } = useGarmentEmbeddings();
  if (!cutout?.embedding) return null;
  const { embedding, color } = cutout;
  return findDuplicate({ embedding, color_hex: color?.hex ?? null }, garments, embeddings);
}

function DuplicateNotice({ garment, onSkip }: { garment: Garment; onSkip: () => void }) {
  return (
    <View role="status" style={[styles.notice, styles.duplicate]}>
      {garment.thumbUrl && (
        <Image
          source={{ uri: garment.thumbUrl }}
          alt={garment.title}
          style={styles.duplicateImage}
        />
      )}
      <View style={styles.duplicateText}>
        <Text
          style={styles.text}
        >{`¿Puede ser que ya la tengas? Se parece a «${garment.title}».`}</Text>
        <Button label="Es la misma: saltear" variant="secondary" onPress={onSkip} />
      </View>
    </View>
  );
}

type ManualFramingProps = {
  source: SourcePhoto;
  onDone: (photo: ProcessedPhoto) => void;
  onCancel: () => void;
};

function ManualFraming({ source, onDone, onCancel }: ManualFramingProps) {
  const window = useWindowDimensions();
  const [framing, setFraming] = useState<Framing>(INITIAL_FRAMING);
  const [status, setStatus] = useState<'idle' | 'working' | 'failed'>('idle');

  // Leaves room for the title and the buttons on small phones.
  const frameWidth = Math.round(
    Math.min(window.width - 48, 360, Math.max(160, (window.height - 400) * FRAME_ASPECT_RATIO)),
  );
  const frame = { width: frameWidth, height: Math.round(frameWidth / FRAME_ASPECT_RATIO) };

  async function confirm() {
    setStatus('working');
    try {
      onDone(await framePhoto(source.uri, getCropRect(framing, source.size, frame)));
    } catch {
      setStatus('failed');
    }
  }

  return (
    <>
      <Title text="Acomodala en el marco" />
      <Text style={styles.text}>Movela con un dedo y agrandala con dos.</Text>
      <PhotoFramer
        uri={source.uri}
        image={source.size}
        frame={frame}
        framing={framing}
        onChange={setFraming}
      />
      {status === 'failed' && (
        <Text role="alert" style={styles.text}>
          No pude preparar la foto. Probá de nuevo.
        </Text>
      )}
      <View style={styles.actions}>
        <Button label="Listo" isLoading={status === 'working'} onPress={confirm} />
        <Button
          label="Volver"
          variant="secondary"
          disabled={status === 'working'}
          onPress={onCancel}
        />
      </View>
    </>
  );
}

function Waiting({ uri, blob, text }: { uri?: string; blob?: Blob; text: string }) {
  return (
    <>
      <Title text={text} />
      {blob ? (
        <BlobImage blob={blob} label="Tu foto" />
      ) : (
        <Image source={{ uri }} alt="Tu foto" style={styles.photo} />
      )}
      <ActivityIndicator color={colors.cherry} />
    </>
  );
}

function BlobImage({ blob, label }: { blob: Blob; label: string }) {
  const uri = useBlobUrl(blob);
  // The empty box keeps the rest of the screen in place.
  return uri ? (
    <Image source={{ uri }} alt={label} style={styles.photo} />
  ) : (
    <View style={styles.photo} />
  );
}

function Title({ text }: { text: string }) {
  return (
    <Text role="heading" aria-level={1} style={styles.title}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.title, fontSize: 28, textAlign: 'center', color: colors.wine },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.wine },
  centered: { maxWidth: 360, textAlign: 'center' },
  photo: { width: 210, height: 280, borderRadius: 20, backgroundColor: colors.pink },
  photoActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: -8 },
  notice: {
    width: '100%',
    maxWidth: 400,
    gap: 8,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.pink,
  },
  duplicate: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  duplicateImage: { width: 78, height: 104, borderRadius: 12 },
  duplicateText: { flex: 1, gap: 12 },
  actions: { width: '100%', maxWidth: 360, gap: 12, marginTop: 'auto' },
});
