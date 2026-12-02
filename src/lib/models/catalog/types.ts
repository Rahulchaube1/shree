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
};
export type CatalogPage = {
  items: Offer[];
  total: number;
  offset: number;
  offline: string[];
};
