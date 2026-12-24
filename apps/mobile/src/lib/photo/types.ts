import type { MeasuredColor } from './color';
import type { PhotoIssue } from './quality';

export type ProcessedPhoto = {
  /** 768x1024 JPEG, for the garment page and the AI analysis. */
  photo: Blob;
  /** 300x400 JPEG, for the grid. */
  thumb: Blob;
};

/** A garment on its own, centered on a plain background. */
export type Cutout = ProcessedPhoto & {
  /** Of the garment, without the background. */
  color: MeasuredColor | null;
  /** See similarity.ts. */
  embedding: number[] | null;
};

export type PreparedPhoto = {
  /**
   * Empty when the garment can't be told apart. There are two when someone is
   * wearing, for example, a top and trousers: the most visible comes first.
   */
  cutouts: Cutout[];
  /** Whether someone is wearing the garment. */
  isWorn: boolean;
  /** The photo as it was taken, cropped around the garment. */
  framed: ProcessedPhoto;
  issues: PhotoIssue[];
};
