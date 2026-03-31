import { DashboardConfig } from '../types';

const STORAGE_KEY = 'cirro-dash-config';

export const storage = {
  saveDashboard(config: DashboardConfig): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (error) {
      console.error('Failed to save dashboard config:', error);
    }
  },

  loadDashboard(): DashboardConfig | null {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Failed to load dashboard config:', error);
      return null;
    }
  },

  clearDashboard(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error('Failed to clear dashboard config:', error);
    }
  }
};
