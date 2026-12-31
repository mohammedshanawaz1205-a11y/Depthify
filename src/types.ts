export type NameStyle =
  | 'All'
  | 'Modern'
  | 'Technical'
  | 'Editorial'
  | 'Playful'
  | 'Short';

export type NamingPattern =
  | 'Blend'
  | 'Compound'
  | 'Affix'
  | 'Coined';

export type DashboardTab = 'generator' | 'shortlist' | 'compare' | 'history';

export type ResultsViewMode = 'cards' | 'table';

export type SortOption = 'relevance' | 'shortest' | 'alphabetical' | 'syllables';

export interface NameIdea {
  id: string;
  name: string;
  slug: string;
  style: Exclude<NameStyle, 'All'>;
  pattern: NamingPattern;
  length: number;
  syllables: number;
  etymology: string;
  keywordsUsed: string[];
  tagline: string;
  altTaglines: string[];
  domains: string[];
  handle: string;
  pronunciation: string;
  relevanceRank: number;
  accentHue: number;
  iconVariant: number;
  createdAt: number;
}

export interface SavedNameItem extends NameIdea {
  savedAt: number;
  note: string;
  customTagline?: string;
}

export interface GeneratorConfig {
  keywords: string[];
  style: NameStyle;
  patterns: NamingPattern[];
  maxLength: number;
  batchSize: 12 | 24 | 36;
  includeNumbers: boolean;
}

export interface GenerationSession {
  id: string;
  keywords: string[];
  style: NameStyle;
  patterns: NamingPattern[];
  maxLength: number;
  count: number;
  sampleNames: string[];
  createdAt: number;
  results: NameIdea[];
}

export interface KeywordPreset {
  id: string;
  label: string;
  description: string;
  keywords: string[];
  recommendedStyle: NameStyle;
}
