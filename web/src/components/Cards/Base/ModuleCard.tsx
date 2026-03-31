import React, { useState, useCallback, useEffect } from 'react';
import { Banner } from '@neo4j-ndl/react';
import { neo4jService } from '../../../services/neo4jService';
import './ModuleCard.css';

interface ModuleCardProps {
    cardId: string;
    title: string;
    query: string;
    apiEndpoint: string;
    description?: string;
    onRun?: React.RefObject<(() => void) | null>;
    onStop?: React.RefObject<(() => void) | null>;
    onStatusChange?: (isRunning: boolean) => void;
    onResults?: (results: any) => void;
    children?: React.ReactNode;
}

interface ModuleStatus {
    isRunning: boolean;
    error: string | null;
    progress: number;
    message: string;
}

export const ModuleCard: React.FC<ModuleCardProps> = ({
    query,
    apiEndpoint,
    onRun,
    onStop,
    onStatusChange,
    onResults,
    children
}) => {
    const [status, setStatus] = useState<ModuleStatus>({
        isRunning: false,
        error: null,
        progress: 0,
        message: 'Ready to run analysis'
    });
    const [abortController, setAbortController] = useState<AbortController | null>(null);

    const updateStatus = useCallback((updates: Partial<ModuleStatus>) => {
        setStatus(prev => ({ ...prev, ...updates }));
    }, []);

    const runModule = useCallback(async () => {
        if (status.isRunning) return;

        const controller = new AbortController();
        setAbortController(controller);

        updateStatus({
            isRunning: true,
            error: null,
            progress: 0,
            message: 'Executing Neo4j query...'
        });

        try {
            updateStatus({ progress: 20, message: 'Fetching data from Neo4j...' });
            const queryResult = await neo4jService.executeQuery(query);

            if (controller.signal.aborted) return;

            updateStatus({ progress: 40, message: 'Sending data to analysis API...' });

            const extracted_results = queryResult.records[0]?.result || {};
            const resultsData = extracted_results.data || [];

            const response = await fetch(apiEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ data: resultsData }),
                signal: controller.signal
            });

            if (!response.ok) {
                throw new Error(`API request failed: ${response.status} ${response.statusText}`);
            }

            if (controller.signal.aborted) return;

            updateStatus({ progress: 60, message: 'Processing analysis results...' });

            const result = await response.json();

            if (controller.signal.aborted) return;

            updateStatus({ isRunning: false, error: null, progress: 100, message: '' });

            if (onResults) {
                onResults(result);
            }

        } catch (error: any) {
            if (error.name === 'AbortError') {
                updateStatus({ isRunning: false, error: null, progress: 0, message: 'Analysis cancelled' });
            } else {
                updateStatus({
                    isRunning: false,
                    error: error.message || 'Unknown error occurred',
                    progress: 0,
                    message: 'Analysis failed'
                });
            }
        } finally {
            setAbortController(null);
        }
    }, [apiEndpoint, onResults, query, status.isRunning, updateStatus]);

    // Expose runModule to parent component
    React.useEffect(() => {
        if (onRun) {
            onRun.current = runModule;
        }
    }, [onRun, runModule]);

    // Notify parent of status changes
    React.useEffect(() => {
        if (onStatusChange) {
            onStatusChange(status.isRunning);
        }
    }, [status.isRunning, onStatusChange]);

    const stopModule = useCallback(() => {
        if (abortController) {
            abortController.abort();
            setAbortController(null);
        }
    }, [abortController]);

    useEffect(() => () => abortController?.abort(), [abortController]);

    // Expose stopModule to parent component
    React.useEffect(() => {
        if (onStop) {
            onStop.current = stopModule;
        }
    }, [onStop, stopModule]);

    return (
        <div className="module-card-content">
            {status.message && (
                <div className="text-sm text-gray-600 mb-2">
                    {status.message}
                </div>
            )}

            {status.isRunning && status.progress > 0 && (
                <div className="module-card-progress mb-4">
                    <div className="module-card-progress-bar">
                        <div
                            className="module-card-progress-fill"
                            style={{ width: `${status.progress}%` }}
                        />
                    </div>
                </div>
            )}

            {status.error && (
                <div className="mb-4">
                    <Banner variant="danger" isCloseable={false}>
                        <Banner.Header>Module Error</Banner.Header>
                        <Banner.Description>{status.error}</Banner.Description>
                    </Banner>
                </div>
            )}

            {children}
        </div>
    );
};