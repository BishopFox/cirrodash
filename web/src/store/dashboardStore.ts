import { create } from 'zustand';
import { DashboardConfig, Tab, Card } from '../types';
import { storage } from '../utils/storage';

const NAVIGATION_STATE_KEY = 'cirro-dash-navigation-state';

interface NavigationState {
  currentPage: 'dashboards' | 'analysis';
  currentAnalysisTab: string;
}

interface DashboardStore {
  config: DashboardConfig;
  currentPage: 'dashboards' | 'analysis';
  currentAnalysisTab: string;
  setConfig: (config: DashboardConfig) => void;
  setCurrentPage: (page: 'dashboards' | 'analysis') => void;
  setCurrentAnalysisTab: (tabId: string) => void;
  restoreNavigation: () => void;
  addTab: (name: string) => void;
  removeTab: (tabId: string) => void;
  renameTab: (tabId: string, name: string) => void;
  setActiveTab: (tabId: string) => void;
  addCard: (tabId: string, card: Card) => void;
  updateCard: (tabId: string, cardId: string, card: Partial<Card>) => void;
  removeCard: (tabId: string, cardId: string) => void;
  reorderTabs: (dragIndex: number, hoverIndex: number) => void;
  loadFromStorage: () => Promise<void>;
  exportConfig: () => void;
  importConfig: (file: File) => Promise<void>;
  resetToDefault: () => Promise<void>;
}

// Helper functions for navigation state persistence
const saveNavigationState = (page: 'dashboards' | 'analysis', analysisTab: string) => {
  const state: NavigationState = { currentPage: page, currentAnalysisTab: analysisTab };
  sessionStorage.setItem(NAVIGATION_STATE_KEY, JSON.stringify(state));
};

const getNavigationState = (): NavigationState | null => {
  const stored = sessionStorage.getItem(NAVIGATION_STATE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return null;
    }
  }
  return null;
};


const createDefaultConfig = async (): Promise<DashboardConfig> => {
  try {
    // Try to load default configuration from public/default_config.json
    const response = await fetch('/default_config.json');
    if (response.ok) {
      const defaultConfig = await response.json();

      // Validate the structure
      if (defaultConfig.tabs && Array.isArray(defaultConfig.tabs) && defaultConfig.tabs.length > 0) {
        // Ensure we have a valid activeTabId
        const config: DashboardConfig = {
          tabs: defaultConfig.tabs,
          activeTabId: defaultConfig.activeTabId && defaultConfig.tabs.find((t: Tab) => t.id === defaultConfig.activeTabId)
            ? defaultConfig.activeTabId
            : defaultConfig.tabs[0]?.id || ''
        };

        // Load help content for cards if available
        for (const tab of defaultConfig.tabs) {
          for (const card of tab.cards) {
            if (card.help) {
              localStorage.setItem(`cirro-dash-card-help-${card.id}`, card.help);
            }
          }
        }

        return config;
      }
    }
  } catch (error) {
    console.warn('Could not load default configuration, using fallback:', error);
  }

  // Fallback to simple default if loading fails
  return {
    tabs: [
      {
        id: crypto.randomUUID(),
        name: 'Dashboard',
        cards: []
      }
    ],
    activeTabId: ''
  };
};

export const useDashboardStore = create<DashboardStore>((set, get) => {
  // Initialize with a simple config, will be replaced by loadFromStorage
  const initialConfig: DashboardConfig = {
    tabs: [
      {
        id: crypto.randomUUID(),
        name: 'Dashboard',
        cards: []
      }
    ],
    activeTabId: ''
  };
  initialConfig.activeTabId = initialConfig.tabs[0].id;

  return {
    config: initialConfig,
    currentPage: 'dashboards' as const,
    currentAnalysisTab: 'dns',

    setConfig: (config) => {
      set({ config });
      storage.saveDashboard(config);
    },

    setCurrentPage: (page) => {
      set({ currentPage: page });
      saveNavigationState(page, get().currentAnalysisTab);
    },

    setCurrentAnalysisTab: (tabId) => {
      set({ currentAnalysisTab: tabId });
      saveNavigationState(get().currentPage, tabId);
    },

    restoreNavigation: () => {
      const savedState = getNavigationState();
      if (savedState) {
        set({
          currentPage: savedState.currentPage,
          currentAnalysisTab: savedState.currentAnalysisTab
        });
      }
    },

    addTab: (name) => {
      const newTab: Tab = {
        id: crypto.randomUUID(),
        name,
        cards: []
      };
      const config = get().config;
      const newConfig = {
        ...config,
        tabs: [...config.tabs, newTab]
      };
      set({ config: newConfig });
      storage.saveDashboard(newConfig);
    },

    removeTab: (tabId) => {
      const config = get().config;
      const tabs = config.tabs.filter(t => t.id !== tabId);
      if (tabs.length === 0) {
        tabs.push({
          id: crypto.randomUUID(),
          name: 'Dashboard',
          cards: []
        });
      }
      const newConfig = {
        ...config,
        tabs,
        activeTabId: config.activeTabId === tabId ? tabs[0].id : config.activeTabId
      };
      set({ config: newConfig });
      storage.saveDashboard(newConfig);
    },

    renameTab: (tabId, name) => {
      const config = get().config;
      const tabs = config.tabs.map(t =>
        t.id === tabId ? { ...t, name } : t
      );
      const newConfig = { ...config, tabs };
      set({ config: newConfig });
      storage.saveDashboard(newConfig);
    },

    setActiveTab: (tabId) => {
      const config = get().config;
      const newConfig = { ...config, activeTabId: tabId };
      set({ config: newConfig });
      storage.saveDashboard(newConfig);
    },

    addCard: (tabId, card) => {
      const config = get().config;
      const tabs = config.tabs.map(t =>
        t.id === tabId ? { ...t, cards: [...t.cards, card] } : t
      );
      const newConfig = { ...config, tabs };
      set({ config: newConfig });
      storage.saveDashboard(newConfig);
    },

    updateCard: (tabId, cardId, cardUpdate) => {
      const config = get().config;
      const tabs = config.tabs.map(t =>
        t.id === tabId
          ? {
            ...t,
            cards: t.cards.map(c =>
              c.id === cardId ? { ...c, ...cardUpdate } : c
            )
          }
          : t
      );
      const newConfig = { ...config, tabs };
      set({ config: newConfig });
      storage.saveDashboard(newConfig);
    },

    removeCard: (tabId, cardId) => {
      const config = get().config;
      const tabs = config.tabs.map(t =>
        t.id === tabId
          ? { ...t, cards: t.cards.filter(c => c.id !== cardId) }
          : t
      );
      const newConfig = { ...config, tabs };
      set({ config: newConfig });
      storage.saveDashboard(newConfig);
    },

    reorderTabs: (dragIndex, hoverIndex) => {
      const config = get().config;
      const newTabs = [...config.tabs];
      const dragTab = newTabs[dragIndex];
      newTabs.splice(dragIndex, 1);
      newTabs.splice(hoverIndex, 0, dragTab);
      const newConfig = { ...config, tabs: newTabs };
      set({ config: newConfig });
      storage.saveDashboard(newConfig);
    },

    loadFromStorage: async () => {
      const saved = storage.loadDashboard();
      if (saved && saved.tabs.length > 0) {
        set({ config: saved });
      } else {
        // Load default configuration if no saved data exists
        const defaultConfig = await createDefaultConfig();
        defaultConfig.activeTabId = defaultConfig.activeTabId || defaultConfig.tabs[0]?.id || '';
        set({ config: defaultConfig });
        storage.saveDashboard(defaultConfig);
      }
    },

    exportConfig: () => {
      const config = get().config;

      // Include help content and transpose state for each card
      const configWithHelp = {
        ...config,
        tabs: config.tabs.map(tab => ({
          ...tab,
          cards: tab.cards.map(card => {
            const helpContent = localStorage.getItem(`cirro-dash-card-help-${card.id}`);
            const transposeState = localStorage.getItem(`cirro-dash-table-transpose-${card.id}`);
            return {
              ...card,
              ...(helpContent ? { help: helpContent } : {}),
              ...(transposeState && card.type === 'table' ? { isTransposed: transposeState === 'true' } : {})
            };
          })
        }))
      };

      const exportData = {
        ...configWithHelp,
        exportedAt: new Date().toISOString(),
        version: '1.0.0'
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json'
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cirro-dash-config-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    },

    importConfig: async (file: File) => {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = (e) => {
          try {
            const content = e.target?.result as string;
            const importedData = JSON.parse(content);

            // Validate structure
            if (!importedData.tabs || !Array.isArray(importedData.tabs)) {
              throw new Error('Invalid configuration file: missing or invalid tabs');
            }

            // Validate each tab
            for (const tab of importedData.tabs) {
              if (!tab.id || !tab.name || !Array.isArray(tab.cards)) {
                throw new Error('Invalid configuration file: invalid tab structure');
              }

              // Validate each card
              for (const card of tab.cards) {
                if (!card.id || !card.title || !card.query || !card.type) {
                  throw new Error('Invalid configuration file: invalid card structure');
                }
                if (!['table', 'graph', 'count'].includes(card.type)) {
                  throw new Error(`Invalid configuration file: unknown card type '${card.type}'`);
                }
              }
            }

            // Create new config ensuring we have a valid activeTabId
            const newConfig: DashboardConfig = {
              tabs: importedData.tabs,
              activeTabId: importedData.activeTabId && importedData.tabs.find((t: Tab) => t.id === importedData.activeTabId)
                ? importedData.activeTabId
                : importedData.tabs[0]?.id || ''
            };

            // Restore help content and transpose state to localStorage
            for (const tab of importedData.tabs) {
              for (const card of tab.cards) {
                if (card.help) {
                  localStorage.setItem(`cirro-dash-card-help-${card.id}`, card.help);
                }
                // Restore transpose state for table cards
                if (card.type === 'table' && typeof card.isTransposed === 'boolean') {
                  localStorage.setItem(`cirro-dash-table-transpose-${card.id}`, card.isTransposed.toString());
                }
              }
            }

            // Apply the configuration
            set({ config: newConfig });
            storage.saveDashboard(newConfig);
            resolve();
          } catch (error) {
            reject(new Error(
              error instanceof Error
                ? `Failed to import configuration: ${error.message}`
                : 'Failed to import configuration: Invalid JSON file'
            ));
          }
        };

        reader.onerror = () => {
          reject(new Error('Failed to read file'));
        };

        reader.readAsText(file);
      });
    },

    resetToDefault: async () => {
      // Clear existing help content and table states from localStorage
      const existingKeys = Object.keys(localStorage).filter(key =>
        key.startsWith('cirro-dash-card-help-') ||
        key.startsWith('cirro-dash-table-transpose-') ||
        key.startsWith('cirro-dash-table-page-size-') ||
        key.startsWith('cirro-dash-table-sort-column-') ||
        key.startsWith('cirro-dash-table-sort-direction-') ||
        key.startsWith('cirro-dash-table-filters-')
      );
      existingKeys.forEach(key => localStorage.removeItem(key));

      // Load fresh default configuration
      const defaultConfig = await createDefaultConfig();
      defaultConfig.activeTabId = defaultConfig.activeTabId || defaultConfig.tabs[0]?.id || '';

      // Apply the default configuration
      set({ config: defaultConfig });
      storage.saveDashboard(defaultConfig);
    }
  };
});
