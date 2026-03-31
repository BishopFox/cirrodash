import { create } from 'zustand';
import { ConnectionConfig } from '../types/index';
import { neo4jService } from '../services/neo4jService';

const SESSION_STORAGE_KEY = 'cirro-dash-connection-config';

interface AuthStore {
  isAuthenticated: boolean;
  isConnecting: boolean;
  error: string | null;
  connectionConfig: ConnectionConfig | null;
  connect: (config: ConnectionConfig, rememberMe?: boolean) => Promise<void>;
  disconnect: () => Promise<void>;
  restoreFromSession: () => Promise<void>;
}

// Helper functions for sessionStorage
const saveCredentialsToSession = (config: ConnectionConfig, rememberMe: boolean) => {
  if (rememberMe) {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(config));
  }
};

const getCredentialsFromSession = (): ConnectionConfig | null => {
  const stored = sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return null;
    }
  }
  return null;
};

const clearCredentialsFromSession = () => {
  sessionStorage.removeItem(SESSION_STORAGE_KEY);
};

export const useAuthStore = create<AuthStore>((set) => ({
  isAuthenticated: false,
  isConnecting: false,
  error: null,
  connectionConfig: null,

  connect: async (config, rememberMe = false) => {
    set({ isConnecting: true, error: null });
    try {
      await neo4jService.connect(config);
      saveCredentialsToSession(config, rememberMe);
      set({
        isAuthenticated: true,
        isConnecting: false,
        connectionConfig: config,
        error: null
      });
    } catch (error) {
      set({
        isAuthenticated: false,
        isConnecting: false,
        error: error instanceof Error ? error.message : 'Connection failed'
      });
      throw error;
    }
  },

  disconnect: async () => {
    await neo4jService.disconnect();
    clearCredentialsFromSession();
    set({
      isAuthenticated: false,
      connectionConfig: null,
      error: null
    });
  },

  restoreFromSession: async () => {
    const storedConfig = getCredentialsFromSession();
    if (storedConfig) {
      set({ isConnecting: true, error: null });
      try {
        await neo4jService.connect(storedConfig);
        set({
          isAuthenticated: true,
          isConnecting: false,
          connectionConfig: storedConfig,
          error: null
        });
      } catch (error) {
        // Silent fail: if stored credentials fail, clear them and show login
        clearCredentialsFromSession();
        set({
          isAuthenticated: false,
          isConnecting: false,
          connectionConfig: null,
          error: error instanceof Error ? error.message : 'Connection failed'
        });
      }
    }
  }
}));
