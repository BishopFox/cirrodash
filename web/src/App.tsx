import { useAuthStore } from './store/authStore';
import { useThemeStore } from './store/themeStore';
import { LoginForm } from './components/Login/LoginForm';
import { Dashboard } from './components/Dashboard/Dashboard';
import { useDashboardStore } from './store/dashboardStore';
import '@neo4j-ndl/base/lib/neo4j-ds-styles.css';
import './App.css';
import { useEffect, useState } from 'react';

function App() {
  const { isAuthenticated, restoreFromSession } = useAuthStore();
  const { isDarkMode } = useThemeStore();
  const { restoreNavigation } = useDashboardStore();
  const [isInitializing, setIsInitializing] = useState(true);

  // Restore session from sessionStorage and ensure theme class is applied on mount
  useEffect(() => {
    const initializeApp = async () => {
      // Try to restore from sessionStorage
      await restoreFromSession();
      // Restore navigation state
      restoreNavigation();
      setIsInitializing(false);
    };

    initializeApp();
  }, [restoreFromSession, restoreNavigation]);

  // Ensure theme class is applied on mount and when it changes
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Show login form during initialization and if not authenticated
  // Once initialized, if authenticated show dashboard, otherwise show login
  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--theme-background-light)' }}>
        <div style={{ color: 'var(--theme-text)' }}>Restoring session...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {isAuthenticated ? <Dashboard /> : <LoginForm />}
    </div>
  );
}

export default App;
