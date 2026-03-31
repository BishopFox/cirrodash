import React, { useEffect } from 'react';
import { useDashboardStore } from '../../store/dashboardStore';
import { useAuthStore } from '../../store/authStore';
import { NavBar } from '../common/NavBar';
import { TabPanel } from './CardPanel';
import { AnalysisDashboard } from '../Analysis/AnalysisDashboard';
import { DarkModeToggle } from '../common/DarkModeToggle';
import { OutlinedButton, Typography } from '@neo4j-ndl/react';
import './Dashboard.css';

export const Dashboard: React.FC = () => {
  const { loadFromStorage, currentPage } = useDashboardStore();
  const { disconnect, connectionConfig } = useAuthStore();

  useEffect(() => {
    const loadConfig = async () => {
      await loadFromStorage();
    };
    loadConfig();
  }, [loadFromStorage]);

  const handleLogout = async () => {
    await disconnect();
  };

  return (
    <div className="flex flex-col h-screen dashboard-container">
      <header className="border-b py-4 px-8 dashboard-header">
        <div className="flex justify-between items-center w-full">
          <div className="flex items-center gap-3">
            <img src="/favicon.png" alt="CirroDash" className="h-8 w-8 object-contain" />
            <Typography variant="title-3" className="dashboard-title">CirroDash</Typography>
          </div>
          <div className="flex items-center gap-4">
            <DarkModeToggle />

            <div className="flex items-center gap-2 py-2 px-4 rounded text-sm dashboard-user-info">
              <span>👤</span>
              <span>{connectionConfig?.username}@{connectionConfig?.server}:{connectionConfig?.port}</span>
            </div>
            <OutlinedButton
              size="small"
              onClick={handleLogout}
              className="dashboard-logout-btn"
            >
              Disconnect
            </OutlinedButton>
          </div>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <NavBar />
        <div className="flex-1 flex flex-col overflow-hidden">
          {currentPage === 'dashboards' ? (
            <TabPanel />
          ) : (
            <AnalysisDashboard />
          )}
        </div>
      </div>
    </div>
  );
};
