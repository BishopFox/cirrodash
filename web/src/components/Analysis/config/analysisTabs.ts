export interface AnalysisTab {
  id: string;
  name: string;
}

export const ANALYSIS_TABS: AnalysisTab[] = [
  { id: 'dns', name: 'DNS Analysis' },
  { id: 'cap', name: 'Conditional Access Policies' }
];
