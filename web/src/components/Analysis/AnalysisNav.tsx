import React, { useEffect, useMemo } from 'react';
import { DNSAnalysis } from './DNSAnalysis';
import { CAPAnalysis } from './CAPAnalysis';
import { ANALYSIS_TABS } from './config/analysisTabs';
import { useDashboardStore } from '../../store/dashboardStore';

export const AnalysisNav: React.FC = () => null;

export const AnalysisContent: React.FC = () => {
    const { currentAnalysisTab, setCurrentAnalysisTab } = useDashboardStore();

    const activeAnalysisTab = useMemo(() => {
        const fallbackId = ANALYSIS_TABS[0]?.id || 'dns';
        return ANALYSIS_TABS.find(tab => tab.id === currentAnalysisTab)?.id || fallbackId;
    }, [currentAnalysisTab]);

    useEffect(() => {
        if (activeAnalysisTab !== currentAnalysisTab) {
            setCurrentAnalysisTab(activeAnalysisTab);
        }
    }, [activeAnalysisTab, currentAnalysisTab, setCurrentAnalysisTab]);

    const renderTabContent = () => {
        switch (activeAnalysisTab) {
            case 'dns':
                return <DNSAnalysis />;
            case 'cap':
                return <CAPAnalysis />;
            default:
                return (
                    <div className="p-6 text-center">
                        <h2 className="text-xl font-semibold text-theme-text mb-2">
                            Analysis Coming Soon
                        </h2>
                        <p className="text-theme-text-secondary">
                            This analysis feature is under development.
                        </p>
                    </div>
                );
        }
    };

    return (
        <div className="h-full overflow-y-auto bg-[var(--theme-background-light)] text-[var(--theme-text)]">
            {renderTabContent()}
        </div>
    );
};