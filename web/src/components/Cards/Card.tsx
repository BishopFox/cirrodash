import React, {
    forwardRef,
    useCallback,
    useEffect,
    useImperativeHandle,
    useMemo,
    useRef,
    useState
} from 'react';
import { IconButton, LoadingSpinner, Banner } from '@neo4j-ndl/react';
import {
    ArrowPathIconOutline,
    ArrowsPointingOutIconOutline,
    CameraIconOutline,
    ChevronDownIconSolid,
    PencilIconOutline,
    QuestionMarkCircleIconOutline,
    StopIconSolid,
    TrashIconOutline,
    PlayIconSolid,
    XMarkIconOutline
} from '@neo4j-ndl/react/icons';
import { Card as CardType } from '../../types';
import { useDashboardStore } from '../../store/dashboardStore';
import { neo4jService } from '../../services/neo4jService';
import { TableCard, TableCardRef } from './Base/TableCard';
import { CountCard } from './Base/CountCard';
import { ModuleCard } from './Base/ModuleCard';
import { ANALYSIS_CONFIGS } from '../Analysis/config/analysisTypes';
import { CardEditor } from './CardEditor';
import { HelpModal } from './HelpModal';

interface CardProps {
    card: CardType;
    tabId: string;
}

export interface CardRef {
    runModule: () => void;
}

type ActionRenderer = (ctx: {
    size: 'small' | 'medium';
    isFullscreen: boolean;
    openFullscreen: () => void;
    closeFullscreen: () => void;
    toggleFullscreen: () => void;
}) => React.ReactNode;

interface CardShellProps {
    cardId: string;
    title: string;
    shortDescription?: string;
    meta?: React.ReactNode;
    loading?: boolean;
    children: React.ReactNode;
    renderActions?: ActionRenderer;
    minHeight?: string;
}

const CardShell: React.FC<CardShellProps> = ({
    cardId,
    title,
    shortDescription,
    meta,
    loading,
    children,
    renderActions,
    minHeight = '400px'
}) => {
    const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
        const stored = localStorage.getItem(`cirro-dash-card-collapsed-${cardId}`);
        return stored === 'true';
    });
    const [isFullscreen, setIsFullscreen] = useState(false);

    useEffect(() => {
        localStorage.setItem(`cirro-dash-card-collapsed-${cardId}`, isCollapsed.toString());
    }, [cardId, isCollapsed]);

    const toggleCollapse = useCallback(() => setIsCollapsed(prev => !prev), []);
    const openFullscreen = useCallback(() => setIsFullscreen(true), []);
    const closeFullscreen = useCallback(() => setIsFullscreen(false), []);
    const toggleFullscreen = useCallback(() => setIsFullscreen(prev => !prev), []);

    const Header = useCallback(
        (size: 'small' | 'medium') => (
            <div
                className="flex justify-between items-center p-4 border-b flex-shrink-0"
                style={{ borderColor: 'var(--theme-border)' }}
            >
                <div className="flex items-center gap-2">
                    <button
                        onClick={toggleCollapse}
                        className="p-1 hover:bg-theme-background-light rounded transition-colors"
                        title={isCollapsed ? 'Expand card' : 'Collapse card'}
                    >
                        <ChevronDownIconSolid
                            className={`w-4 h-4 text-theme-text-secondary transition-transform duration-200 ${isCollapsed ? '-rotate-90' : ''}`}
                        />
                    </button>
                    <h5 className="m-0 text-sm font-semibold" style={{ color: 'var(--theme-text)' }}>
                        {title}
                    </h5>
                    {shortDescription && (
                        <p className="m-0 text-xs mt-1" style={{ color: 'var(--theme-text-secondary)' }}>
                            {shortDescription}
                        </p>
                    )}
                    {meta && <div className="text-xs font-normal mt-1" style={{ color: 'var(--theme-text-secondary)' }}>{meta}</div>}
                    {loading && <LoadingSpinner size={size === 'small' ? 'small' : 'medium'} />}
                </div>
                <div className="flex gap-1 items-center">
                    {renderActions?.({
                        size,
                        isFullscreen,
                        openFullscreen,
                        closeFullscreen,
                        toggleFullscreen
                    })}
                </div>
            </div>
        ),
        [toggleCollapse, isCollapsed, title, shortDescription, meta, loading, renderActions, isFullscreen, openFullscreen, closeFullscreen, toggleFullscreen]
    );

    const contentWrapperClass = isCollapsed
        ? 'max-h-0 opacity-0 pointer-events-none overflow-hidden p-0'
        : 'flex-1 p-4';

    return (
        <>
            <div
                className={`border rounded-lg overflow-hidden flex flex-col w-full transition-all duration-200 hover:shadow-md`}
                style={{
                    minHeight: isCollapsed ? '60px' : minHeight,
                    backgroundColor: 'var(--theme-background)',
                    borderColor: 'var(--theme-border)'
                }}
            >
                {Header('small')}
                <div className={`overflow-auto transition-all duration-200 ${contentWrapperClass}`}>
                    {children}
                </div>
            </div>

            {isFullscreen && (
                <div
                    className="fixed inset-0 z-50 flex flex-col"
                    style={{ backgroundColor: 'var(--theme-background)' }}
                >
                    {Header('medium')}
                    <div className="flex-1 overflow-auto p-6" style={{ backgroundColor: 'var(--theme-background)' }}>
                        {children}
                    </div>
                </div>
            )}
        </>
    );
};

interface QueryState {
    data: any[];
    loading: boolean;
    error: string | null;
    refresh: () => Promise<void>;
}

const useQueryData = (query: string, refreshInterval?: number): QueryState => {
    const [data, setData] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const isMountedRef = useRef(true);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    const executeQuery = useCallback(async () => {
        if (!query.trim()) return;

        setLoading(true);
        setError(null);

        try {
            const result = await neo4jService.executeQuery(query);
            if (!isMountedRef.current) return;
            setData(result.records);
        } catch (err) {
            if (!isMountedRef.current) return;
            setError(err instanceof Error ? err.message : 'Query failed');
        } finally {
            if (isMountedRef.current) {
                setLoading(false);
            }
        }
    }, [query]);

    useEffect(() => {
        executeQuery();
    }, [executeQuery]);

    useEffect(() => {
        if (refreshInterval && refreshInterval > 0) {
            const interval = setInterval(executeQuery, refreshInterval * 1000);
            return () => clearInterval(interval);
        }
    }, [refreshInterval, executeQuery]);

    return { data, loading, error, refresh: executeQuery };
};

interface CardViewProps {
    card: CardType;
    tabId: string;
    onRemove: () => void;
    runRef?: React.RefObject<(() => void) | null>;
}

const TableCardView: React.FC<CardViewProps> = ({ card, tabId, onRemove }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [isHelpOpen, setIsHelpOpen] = useState(false);
    const { data, loading, error, refresh } = useQueryData(card.query, card.refreshInterval);
    const tableRef = useRef<TableCardRef | null>(null);

    const hasTableData = data.length > 0;

    const downloadCSV = useCallback(() => {
        if (!hasTableData) return;

        const columns = Object.keys(data[0]);
        const csvContent = [
            columns.map(col => `"${String(col).replace(/"/g, '""')}"`).join(','),
            ...data.map(row =>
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
        const sanitizedCardName = card.title.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '');
        const isoTimestamp = new Date().toISOString().replace(/[:.]/g, '-');
        link.setAttribute('href', url);
        link.setAttribute('download', `cirrodash_${sanitizedCardName}_${isoTimestamp}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }, [card.title, data, hasTableData]);

    const renderActions: ActionRenderer = ({ size, isFullscreen, toggleFullscreen }) => (
        <>
            {hasTableData && (
                <IconButton size={size} onClick={downloadCSV} description="Download table data as CSV">
                    <CameraIconOutline />
                </IconButton>
            )}
            <IconButton size={size} onClick={refresh} description="Refresh">
                <ArrowPathIconOutline />
            </IconButton>
            <IconButton size={size} onClick={() => setIsEditing(true)} description="Edit">
                <PencilIconOutline />
            </IconButton>
            <IconButton size={size} onClick={onRemove} description="Delete">
                <TrashIconOutline />
            </IconButton>
            <IconButton
                size={size}
                onClick={toggleFullscreen}
                description={isFullscreen ? 'Exit Fullscreen' : 'View Fullscreen'}
            >
                {isFullscreen ? <XMarkIconOutline /> : <ArrowsPointingOutIconOutline />}
            </IconButton>
            <IconButton size={size} onClick={() => setIsHelpOpen(true)} description="More Info">
                <QuestionMarkCircleIconOutline />
            </IconButton>
        </>
    );

    const meta = hasTableData ? `(${data.length} results)` : null;

    return (
        <>
            <CardShell
                cardId={card.id}
                title={card.title}
                shortDescription={card.short_description}
                meta={meta}
                loading={loading}
                renderActions={renderActions}
            >
                {error && (
                    <Banner variant="danger" isCloseable={false} className="mb-4">
                        <Banner.Header>Query Error</Banner.Header>
                        <Banner.Description>{error}</Banner.Description>
                    </Banner>
                )}
                {!error && (
                    <TableCard
                        ref={tableRef}
                        data={data}
                        cardId={card.id}
                        initialIsTransposed={card.isTransposed}
                    />
                )}
            </CardShell>

            {isEditing && <CardEditor tabId={tabId} card={card} onClose={() => setIsEditing(false)} />}

            <HelpModal
                isOpen={isHelpOpen}
                onClose={() => setIsHelpOpen(false)}
                cardId={card.id}
                cardTitle={card.title}
                cardType={card.type}
                cardHelp={card.help}
            />
        </>
    );
};

const CountCardView: React.FC<CardViewProps> = ({ card, tabId, onRemove }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [isHelpOpen, setIsHelpOpen] = useState(false);
    const { data, loading, error, refresh } = useQueryData(card.query, card.refreshInterval);

    const renderActions: ActionRenderer = ({ size, isFullscreen, toggleFullscreen }) => (
        <>
            <IconButton size={size} onClick={refresh} description="Refresh">
                <ArrowPathIconOutline />
            </IconButton>
            <IconButton size={size} onClick={() => setIsEditing(true)} description="Edit">
                <PencilIconOutline />
            </IconButton>
            <IconButton size={size} onClick={onRemove} description="Delete">
                <TrashIconOutline />
            </IconButton>
            <IconButton
                size={size}
                onClick={toggleFullscreen}
                description={isFullscreen ? 'Exit Fullscreen' : 'View Fullscreen'}
            >
                {isFullscreen ? <XMarkIconOutline /> : <ArrowsPointingOutIconOutline />}
            </IconButton>
            <IconButton size={size} onClick={() => setIsHelpOpen(true)} description="More Info">
                <QuestionMarkCircleIconOutline />
            </IconButton>
        </>
    );

    return (
        <>
            <CardShell
                cardId={card.id}
                title={card.title}
                shortDescription={card.short_description}
                loading={loading}
                renderActions={renderActions}
            >
                {error && (
                    <Banner variant="danger" isCloseable={false} className="mb-4">
                        <Banner.Header>Query Error</Banner.Header>
                        <Banner.Description>{error}</Banner.Description>
                    </Banner>
                )}
                {!error && <CountCard data={data} />}
            </CardShell>

            {isEditing && <CardEditor tabId={tabId} card={card} onClose={() => setIsEditing(false)} />}

            <HelpModal
                isOpen={isHelpOpen}
                onClose={() => setIsHelpOpen(false)}
                cardId={card.id}
                cardTitle={card.title}
                cardType={card.type}
                cardHelp={card.help}
            />
        </>
    );
};

const AnalysisCardView: React.FC<CardViewProps> = ({ card, onRemove, runRef }) => {
    const [moduleIsRunning, setModuleIsRunning] = useState(false);
    const [analysisHasResults, setAnalysisHasResults] = useState(false);
    const [isHelpOpen, setIsHelpOpen] = useState(false);
    const moduleStopRef = useRef<(() => void) | null>(null);
    const moduleDownloadRef = useRef<(() => void) | null>(null);

    const analysisConfig = useMemo(
        () => ANALYSIS_CONFIGS[card.apiEndpoint as keyof typeof ANALYSIS_CONFIGS],
        [card.apiEndpoint]
    );

    const renderActions: ActionRenderer = ({ size, isFullscreen, toggleFullscreen }) => (
        <>
            <IconButton
                size={size}
                onClick={() => (moduleIsRunning ? moduleStopRef.current?.() : runRef?.current?.())}
                description={moduleIsRunning ? 'Stop Module' : 'Run Module'}
                className={moduleIsRunning ? 'bg-orange-600 hover:bg-orange-700' : 'bg-green-600 hover:bg-green-700'}
            >
                {moduleIsRunning ? <StopIconSolid /> : <PlayIconSolid />}
            </IconButton>
            {analysisHasResults && (
                <IconButton
                    size={size}
                    onClick={() => moduleDownloadRef.current?.()}
                    description="Download table data as CSV"
                >
                    <CameraIconOutline />
                </IconButton>
            )}
            <IconButton
                size={size}
                onClick={toggleFullscreen}
                description={isFullscreen ? 'Exit Fullscreen' : 'View Fullscreen'}
            >
                {isFullscreen ? <XMarkIconOutline /> : <ArrowsPointingOutIconOutline />}
            </IconButton>
            <IconButton size={size} onClick={() => setIsHelpOpen(true)} description="More Info">
                <QuestionMarkCircleIconOutline />
            </IconButton>
            {!analysisConfig && (
                <IconButton size={size} onClick={onRemove} description="Delete">
                    <TrashIconOutline />
                </IconButton>
            )}
        </>
    );

    const AnalysisComponent = analysisConfig?.component as any;

    return (
        <>
            <CardShell
                cardId={card.id}
                title={card.title}
                shortDescription={card.short_description}
                renderActions={renderActions}
                minHeight="300px"
            >
                {analysisConfig ? (
                    <AnalysisComponent
                        cardId={card.id}
                        title={card.title}
                        query={card.query}
                        apiEndpoint={card.apiEndpoint}
                        description={card.help}
                        resultProcessor={analysisConfig.processor}
                        sortKey={analysisConfig.sortKey}
                        onRun={runRef}
                        onStop={moduleStopRef}
                        onStatusChange={setModuleIsRunning}
                        onDownload={moduleDownloadRef}
                        onResultsChange={setAnalysisHasResults}
                    />
                ) : (
                    <ModuleCard
                        cardId={card.id}
                        title={card.title}
                        query={card.query}
                        apiEndpoint={card.apiEndpoint || '/api/analysis/module'}
                        description={card.help}
                        onRun={runRef}
                        onStop={moduleStopRef}
                        onStatusChange={setModuleIsRunning}
                    />
                )}
            </CardShell>

            <HelpModal
                isOpen={isHelpOpen}
                onClose={() => setIsHelpOpen(false)}
                cardId={card.id}
                cardTitle={card.title}
                cardType={card.type}
                cardHelp={card.help}
            />
        </>
    );
};

export const Card = forwardRef<CardRef, CardProps>(({ card, tabId }, ref) => {
    const { removeCard } = useDashboardStore();
    const moduleRunRef = useRef<(() => void) | null>(null);

    const handleRemove = useCallback(() => {
        if (confirm('Are you sure you want to delete this card?')) {
            removeCard(tabId, card.id);
        }
    }, [removeCard, tabId, card.id]);

    useImperativeHandle(ref, () => ({
        runModule: () => {
            moduleRunRef.current?.();
        }
    }));

    switch (card.type) {
        case 'table':
            return <TableCardView card={card} tabId={tabId} onRemove={handleRemove} />;
        case 'count':
            return <CountCardView card={card} tabId={tabId} onRemove={handleRemove} />;
        case 'module':
            return <AnalysisCardView card={card} tabId={tabId} onRemove={handleRemove} runRef={moduleRunRef} />;
        default:
            return (
                <CardShell cardId={card.id} title={card.title} shortDescription={card.short_description}>
                    <Banner variant="warning" isCloseable={false}>
                        <Banner.Header>Unknown card type</Banner.Header>
                        <Banner.Description>{card.type}</Banner.Description>
                    </Banner>
                </CardShell>
            );
    }
});
