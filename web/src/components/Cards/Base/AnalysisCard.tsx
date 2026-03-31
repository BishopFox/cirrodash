import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ModuleCard } from './ModuleCard';
import { TableCard, TableCardRef } from './TableCard';

export interface AnalysisCardProps<TInput, TOutput extends Record<string, any>> {
    cardId: string;
    title: string;
    query: string;
    apiEndpoint: string;
    description?: string;
    resultProcessor: (results: TInput) => TOutput[];
    sortKey?: keyof TOutput;
    onRun?: React.RefObject<(() => void) | null>;
    onStop?: React.RefObject<(() => void) | null>;
    onStatusChange?: (isRunning: boolean) => void;
    onDownload?: React.RefObject<(() => void) | null>;
    onResultsChange?: (hasResults: boolean) => void;
}

export function AnalysisCard<TInput, TOutput extends Record<string, any>>({
    cardId,
    title,
    query,
    apiEndpoint,
    description,
    resultProcessor,
    sortKey,
    onRun,
    onStop,
    onStatusChange,
    onDownload,
    onResultsChange
}: AnalysisCardProps<TInput, TOutput>) {
    const [results, setResults] = useState<TOutput[]>([]);
    const [, setIsRunning] = useState(false);
    const onRunRef = useRef<(() => void) | null>(null);
    const onStopRef = useRef<(() => void) | null>(null);
    const tableCardRef = useRef<TableCardRef | null>(null);

    const handleResults = (response: { results: TInput }) => {
        const processed = resultProcessor(response.results);

        const sorted = sortKey
            ? processed.sort((a, b) => String(a[sortKey]).localeCompare(String(b[sortKey])))
            : processed;

        setResults(sorted);
        if (onResultsChange) {
            onResultsChange(sorted.length > 0);
        }
    };

    // Auto-fit columns after table is mounted and rendered
    useEffect(() => {
        if (results.length > 0) {
            // Wait for table to be rendered in DOM before auto-fitting
            const timer = setTimeout(() => {
                if (tableCardRef.current?.fitAllColumns) {
                    tableCardRef.current.fitAllColumns();
                }
            }, 200); // Longer delay to ensure table is fully rendered
            return () => clearTimeout(timer);
        }
    }, [results]);

    const downloadCSV = useCallback(() => {
        if (results.length === 0) return;

        const columns = Object.keys(results[0]);

        const csvContent = [
            columns.map(col => `"${String(col).replace(/"/g, '""')}"`).join(','),
            ...results.map(row =>
                columns
                    .map(col => {
                        const value = row[col] ?? '';
                        return `"${String(value).replace(/"/g, '""')}"`;
                    })
                    .join(',')
            )
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        const sanitizedTitle = title.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '') || 'analysis';
        const isoTimestamp = new Date().toISOString().replace(/[:.]/g, '-');
        link.setAttribute('href', url);
        link.setAttribute('download', `cirrodash_${sanitizedTitle}_${isoTimestamp}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }, [results, title]);

    // Expose download to parent so the icon can live in the card header
    useEffect(() => {
        if (onDownload) {
            onDownload.current = downloadCSV;
        }
    }, [downloadCSV, onDownload]);

    return (
        <ModuleCard
            cardId={cardId}
            title={title}
            query={query}
            apiEndpoint={apiEndpoint}
            description={description}
            onRun={onRun || onRunRef}
            onStop={onStop || onStopRef}
            onStatusChange={onStatusChange || setIsRunning}
            onResults={handleResults}
        >
            {results.length > 0 && (
                <div className="mt-4">
                    <TableCard ref={tableCardRef} data={results} cardId={`${cardId}-table`} disableAutoFit={true} />
                </div>
            )}
        </ModuleCard>
    );
}