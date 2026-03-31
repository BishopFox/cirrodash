import React from 'react';
import { AnalysisContent } from './AnalysisNav';

export const AnalysisDashboard: React.FC = () => {
    return (
        <div className="flex-1 overflow-hidden bg-[var(--theme-background-light)] text-[var(--theme-text)]">
            <AnalysisContent />
        </div>
    );
};