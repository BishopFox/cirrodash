import React from 'react';

interface PaginationControlsProps {
    // Data display props
    startIndex: number;
    endIndex: number;
    totalItems: number;
    originalTotalItems: number;
    isFiltered: boolean;

    // Pagination props
    currentPage: number;
    totalPages: number;
    pageSize: number;
    pageSizeOptions: number[];
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;

    // Table control props
    isTransposed: boolean;
    onTransposeChange: (transposed: boolean) => void;
    isWordWrap?: boolean;
    onWordWrapChange?: (wordWrap: boolean) => void;
    onFitAllColumns?: () => void;

    // Filter props
    hasActiveFilters: boolean;
    onClearAllFilters: () => void;

    // Style props
    position?: 'top' | 'bottom';
}

export const PaginationControls: React.FC<PaginationControlsProps> = ({
    startIndex,
    endIndex,
    totalItems,
    originalTotalItems,
    isFiltered,
    currentPage,
    totalPages,
    pageSize,
    pageSizeOptions,
    onPageChange,
    onPageSizeChange,
    isTransposed,
    onTransposeChange,
    isWordWrap,
    onWordWrapChange,
    onFitAllColumns,
    hasActiveFilters,
    onClearAllFilters,
    position = 'bottom'
}) => {
    const borderClass = position === 'top' ? 'border-b' : 'border-t';

    return (
        <div className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 ${borderClass} border-theme-border bg-theme-background-light pagination-controls`}>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <span className="text-sm text-theme-text-secondary whitespace-nowrap">
                    Showing {startIndex + 1} to {Math.min(endIndex, totalItems)} of {totalItems} entries
                    {isFiltered && (
                        <span className="ml-2 text-theme-primary">(filtered from {originalTotalItems})</span>
                    )}
                </span>
                <div className="flex items-center gap-4">
                    {hasActiveFilters && (
                        <button
                            onClick={onClearAllFilters}
                            className="px-3 py-1 border border-theme-border rounded text-sm transition-colors bg-red-100 text-red-700 hover:bg-red-200 border-red-300 dark:bg-red-900 dark:text-red-200 dark:hover:bg-red-800 dark:border-red-700"
                            title="Clear all filters"
                        >
                            Clear All Filters
                        </button>
                    )}
                    <div className="flex items-center gap-2">
                        <label className="text-sm text-theme-text-secondary whitespace-nowrap">Page size:</label>
                        <select
                            value={pageSize}
                            onChange={(e) => onPageSizeChange(Number(e.target.value))}
                            className="px-2 py-1 border border-theme-border rounded bg-theme-background text-theme-text text-sm focus:outline-none focus:border-theme-primary"
                        >
                            {pageSizeOptions.map(size => (
                                <option key={size} value={size}>{size}</option>
                            ))}
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        <label className="text-sm text-theme-text-secondary whitespace-nowrap">Transpose:</label>
                        <button
                            onClick={() => onTransposeChange(!isTransposed)}
                            className={`px-3 py-1 border border-theme-border rounded text-sm transition-colors ${isTransposed
                                ? 'bg-theme-primary text-white border-theme-primary'
                                : 'bg-theme-background text-theme-text hover:bg-theme-background-light'
                                }`}
                            title={isTransposed ? 'Switch to normal view' : 'Transpose rows and columns'}
                        >
                            {isTransposed ? 'On' : 'Off'}
                        </button>
                    </div>
                    {onWordWrapChange && (
                        <div className="flex items-center gap-2">
                            <label className="text-sm text-theme-text-secondary whitespace-nowrap">Word Wrap:</label>
                            <button
                                onClick={() => onWordWrapChange(!isWordWrap)}
                                className={`px-3 py-1 border border-theme-border rounded text-sm transition-colors ${isWordWrap
                                    ? 'bg-theme-primary text-white border-theme-primary'
                                    : 'bg-theme-background text-theme-text hover:bg-theme-background-light'
                                    }`}
                                title={isWordWrap ? 'Disable word wrap (truncate long text)' : 'Enable word wrap (show full text)'}
                            >
                                {isWordWrap ? 'On' : 'Off'}
                            </button>
                        </div>
                    )}
                    {!isTransposed && onFitAllColumns && (
                        <button
                            onClick={onFitAllColumns}
                            className="px-3 py-1 border border-theme-border rounded text-sm transition-colors bg-theme-background text-theme-text hover:bg-theme-background-light"
                            title="Auto-fit all columns to content width"
                        >
                            Fit All Columns
                        </button>
                    )}
                </div>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto">
                <button
                    onClick={() => onPageChange(1)}
                    disabled={currentPage === 1}
                    className="px-2 sm:px-3 py-1 border border-theme-border rounded bg-theme-background text-theme-text text-sm hover:bg-theme-background-light disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                    First
                </button>
                <button
                    onClick={() => onPageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="px-2 sm:px-3 py-1 border border-theme-border rounded bg-theme-background text-theme-text text-sm hover:bg-theme-background-light disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    ‹
                </button>

                <span className="px-2 sm:px-3 py-1 text-sm text-theme-text whitespace-nowrap">
                    {currentPage} / {totalPages}
                </span>

                <button
                    onClick={() => onPageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="px-2 sm:px-3 py-1 border border-theme-border rounded bg-theme-background text-theme-text text-sm hover:bg-theme-background-light disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    ›
                </button>
                <button
                    onClick={() => onPageChange(totalPages)}
                    disabled={currentPage === totalPages}
                    className="px-2 sm:px-3 py-1 border border-theme-border rounded bg-theme-background text-theme-text text-sm hover:bg-theme-background-light disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                    Last
                </button>
            </div>
        </div>
    );
};