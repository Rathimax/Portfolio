export interface PortfolioProject {
  /** Firestore document ID (or fallback string id for static defaults) */
  docId: string;
  /** Optional numeric ID for backwards compatibility & default accent lookup */
  legacyId?: number;
  title: string;
  description: string;
  detailedDescription?: string;
  features?: string[];
  image: string;
  images: string[];
  tags: string[];
  githubUrl?: string;
  liveUrl?: string;
  /** Optional primary glow hex color for WarpCarousel (e.g. "#22d3ee") */
  accentHex?: string;
  /** Optional secondary gradient hex color for WarpCarousel (e.g. "#1d4ed8") */
  altHex?: string;
  /** Ordering index (ascending: 0 appears first) */
  sortOrder: number;
  /** Whether the project is visible on the public portfolio */
  published: boolean;
}

export type ProjectInput = Omit<PortfolioProject, 'docId'>;
