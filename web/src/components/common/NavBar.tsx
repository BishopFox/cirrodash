import React, { useMemo } from 'react';
import { useDashboardStore } from '../../store/dashboardStore';
import { DashboardNavProvider, DashboardNavHeader, DashboardNavContent } from '../Dashboard/DashboardNav';
import { ANALYSIS_TABS } from '../Analysis/config/analysisTabs';
import './NavBar.css';

const pageOptions = [
    { value: 'dashboards', label: '📊 Dashboards' },
    { value: 'analysis', label: '📈 Analysis' },
];

export const NavBar: React.FC = () => {
    const { currentPage, setCurrentPage, currentAnalysisTab, setCurrentAnalysisTab } = useDashboardStore();

    const pageSelect = useMemo(() => (
        <div className="relative mb-2">
            <select
                id="page-select"
                value={currentPage}
                onChange={(e) => setCurrentPage(e.target.value as 'dashboards' | 'analysis')}
                className="w-full p-2 border rounded text-center focus:outline-none focus:ring-2 navbar-select"
            >
                {pageOptions.map(option => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </div>
    ), [currentPage, setCurrentPage]);

    const analysisNav = (
        <div className="nav-content-area">
            {ANALYSIS_TABS.map((tab) => (
                <div
                    key={tab.id}
                    className={`mb-1 rounded-lg transition-colors ${currentAnalysisTab === tab.id
                        ? 'bg-theme-primary text-white'
                        : 'hover:bg-theme-background-light'
                        } side-nav-item group`}
                >
                    <button
                        onClick={() => setCurrentAnalysisTab(tab.id)}
                        className={`w-full text-left p-3 flex items-center justify-between ${currentAnalysisTab === tab.id
                            ? 'text-white'
                            : 'text-theme-text group-hover:text-theme-text'
                            }`}
                    >
                        <span className="text-sm font-medium whitespace-nowrap overflow-hidden text-ellipsis pr-2">
                            {tab.name}
                        </span>
                    </button>
                </div>
            ))}
        </div>
    );

    if (currentPage === 'analysis') {
        return (
            <div className="nav-container-rounded">
                <div className="nav-header-section">{pageSelect}</div>
                {analysisNav}
            </div>
        );
    }

    return (
        <DashboardNavProvider>
            <div className="nav-container-rounded" style={{ borderRight: '1px solid var(--theme-border)' }}>
                <div className="nav-header-section">
                    {pageSelect}
                    <DashboardNavHeader />
                </div>
                <div className="nav-content-area">
                    <DashboardNavContent />
                </div>
            </div>
        </DashboardNavProvider>
    );
};