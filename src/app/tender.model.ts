export type SourceStatus = 'live' | 'error' | 'link-only' | 'demo';

export interface SourceInfo {
  id: string;
  name: string;
  fullName: string;
  scope: string;
  color: string;
  home: string;
  searchUrl: string;
  status: SourceStatus;
  count: number;
  error: string | null;
  fetchedAt: string;
  ms: number;
}

export interface Tender {
  uid: string;
  source: string;
  title: string;
  refNo: string;
  tenderId: string;
  org: string;
  publishedAt: string | null;
  closingAt: string | null;
  openingAt: string | null;
  url: string;
  searchUrl?: string;
  quantity?: number | null;
  category?: string;
  hasCorrigendum?: boolean;
  demo?: boolean;
}

export interface TenderResponse {
  generatedAt: string;
  demo: boolean;
  sources: SourceInfo[];
  tenders: Tender[];
}

export type ClosingWindow = 'all' | '1' | '3' | '7' | '30';
export type SortKey = 'closing' | 'published' | 'title';
