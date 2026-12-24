import type { MeasuredColor } from './color';
import type { PhotoIssue } from './quality';

export type ProcessedPhoto = {
  /** 768x1024 JPEG, for the garment page and the AI analysis. */
  photo: Blob;
  /** 300x400 JPEG, for the grid. */
  thumb: Blob;
};

export type PreparedPhoto = {
  /** The garment on its own, centered on a plain background. null when it can't be told apart. */
  cutout: ProcessedPhoto | null;
  /** The photo as it was taken, cropped around the garment. */
  framed: ProcessedPhoto;
  issues: PhotoIssue[];
  /** Of the garment, without the background. null when there is no cutout. */
  color: MeasuredColor | null;
  /** See similarity.ts. null when there is no cutout. */
  embedding: number[] | null;
};
