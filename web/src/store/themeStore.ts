import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ThemeStore {
    isDarkMode: boolean;
    toggleDarkMode: () => void;
    setDarkMode: (isDark: boolean) => void;
}

export const useThemeStore = create<ThemeStore>()(
    persist(
        (set, get) => ({
            isDarkMode: false,
            toggleDarkMode: () => {
                const newMode = !get().isDarkMode;
                set({ isDarkMode: newMode });
                updateDOMTheme(newMode);
            },
            setDarkMode: (isDark: boolean) => {
                set({ isDarkMode: isDark });
                updateDOMTheme(isDark);
            },
        }),
        {
            name: 'theme-storage',
            onRehydrateStorage: () => (state) => {
                if (state) {
                    updateDOMTheme(state.isDarkMode);
                }
            },
        }
    )
);

function updateDOMTheme(isDark: boolean) {
    if (isDark) {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }
}

// Initialize theme on app load
if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('theme-storage');
    if (stored) {
        try {
            const { state } = JSON.parse(stored);
            updateDOMTheme(state.isDarkMode);
        } catch (error) {
            console.warn('Failed to parse stored theme:', error);
        }
    }
}