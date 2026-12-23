import type { QualityIssue } from './quality';

export type ProcessedPhoto = {
  /** 768x1024 JPEG, for the garment page and the AI analysis. */
  photo: Blob;
  /** 300x400 JPEG, for the grid. */
  thumb: Blob;
  issues: QualityIssue[];
};
