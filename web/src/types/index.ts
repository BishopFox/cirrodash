export interface ConnectionConfig {
  username: string;
  password: string;
  server: string;
  port: number;
  scheme: 'neo4j' | 'neo4j+s' | 'bolt' | 'bolt+s';
}

export type CardType = 'table' | 'count' | 'module';

export interface Card {
  id: string;
  title: string;
  query: string;
  type: CardType;
  refreshInterval?: number;
  help?: string;
  short_description?: string;
  apiEndpoint?: string;
  isTransposed?: boolean;
}

export interface Tab {
  id: string;
  name: string;
  cards: Card[];
}

export interface DashboardConfig {
  tabs: Tab[];
  activeTabId: string;
}

export interface QueryResult {
  records: any[];
  summary?: any;
}
