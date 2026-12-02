export type Price = 'Free' | 'Paid' | 'Variable';
export type Offer = {
  provider: string;
  service: string;
  key: string;
  name: string;
  kind: string;
  price: Price;
  input?: number;
  output?: number;
  context?: number;
  access: 'ready' | 'connect' | 'external';
  site?: string;
  notice?: string;
};
export type CatalogPage = {
  items: Offer[];
  total: number | null;
  nextCursor?: string;
  offset: number;
  offline: string[];
};
export type ProviderConnection = {
  id: string;
  name: string;
  origin: string;
  connected: boolean;
};
