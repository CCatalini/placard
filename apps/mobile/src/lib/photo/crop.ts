export type Size = { width: number; height: number };

/** Portrait frame shared by every garment photo, so the wardrobe grid looks even. */
export const FRAME_ASPECT_RATIO = 3 / 4;

/** Behind every cutout, so the wardrobe looks even. */
export const BACKDROP = '#F7F2EF';

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

/**
 * How the photo sits behind the frame. At zoom 1 it just covers the frame.
 * Offsets move the photo from the center, in frame pixels.
 */
export type Framing = { zoom: number; offsetX: number; offsetY: number };

export type CropRect = { x: number; y: number; width: number; height: number };

export const INITIAL_FRAMING: Framing = { zoom: MIN_ZOOM, offsetX: 0, offsetY: 0 };

/** Size at which the photo is drawn, in frame pixels. */
export function getDisplaySize(image: Size, frame: Size, zoom: number): Size {
  const scale = Math.max(frame.width / image.width, frame.height / image.height) * zoom;
  return { width: image.width * scale, height: image.height * scale };
}

/** Keeps the zoom in range and the frame fully covered by the photo. */
export function clampFraming(framing: Framing, image: Size, frame: Size): Framing {
  const zoom = clamp(framing.zoom, MIN_ZOOM, MAX_ZOOM);
  const display = getDisplaySize(image, frame, zoom);
  const maxX = Math.max(0, (display.width - frame.width) / 2);
  const maxY = Math.max(0, (display.height - frame.height) / 2);
  return {
    zoom,
    offsetX: clamp(framing.offsetX, -maxX, maxX),
    offsetY: clamp(framing.offsetY, -maxY, maxY),
  };
}

/** Changes the zoom around the center of the frame. */
export function zoomBy(framing: Framing, factor: number, image: Size, frame: Size): Framing {
  const zoom = clamp(framing.zoom * factor, MIN_ZOOM, MAX_ZOOM);
  const ratio = zoom / framing.zoom;
  return clampFraming(
    { zoom, offsetX: framing.offsetX * ratio, offsetY: framing.offsetY * ratio },
    image,
    frame,
  );
}

/** The part of the original photo that is visible in the frame, in photo pixels. */
export function getCropRect(framing: Framing, image: Size, frame: Size): CropRect {
  const { zoom, offsetX, offsetY } = clampFraming(framing, image, frame);
  const scale = getDisplaySize(image, frame, zoom).width / image.width;
  const width = Math.min(image.width, frame.width / scale);
  const height = Math.min(image.height, frame.height / scale);
  return {
    x: clamp((image.width - width) / 2 - offsetX / scale, 0, image.width - width),
    y: clamp((image.height - height) / 2 - offsetY / scale, 0, image.height - height),
    width,
    height,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
