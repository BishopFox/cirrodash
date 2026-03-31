import React, { useState, useRef, useCallback, useEffect, useLayoutEffect, forwardRef, useImperativeHandle, useMemo } from 'react';
import { LoadingSpinner } from '@neo4j-ndl/react';
import './TableCard.css';
import { PaginationControls } from '../../common/PaginationControls';

interface TableCardProps {
  data: any[];
  cardId: string;
  disableAutoFit?: boolean;
  initialIsTransposed?: boolean;
}

export interface TableCardRef {
  fitAllColumns: () => void;
}

type FilterType = 'contains' | 'starts_with' | 'ends_with' | 'not_contains' | 'not_starts_with' | 'not_ends_with' | 'equals' | 'not_equals' | 'is_not_empty';

interface ColumnFilter {
  value: string;
  type: FilterType;
}

type FiltersState = Record<string, ColumnFilter>;

const storageKey = (cardId: string, suffix: string) => `cirro-dash-table-${suffix}-${cardId}`;

const storage = {
  number(cardId: string, suffix: string, fallback: number) {
    const raw = localStorage.getItem(storageKey(cardId, suffix));
    const parsed = raw ? Number(raw) : Number.NaN;
    return Number.isFinite(parsed) ? parsed : fallback;
  },
  boolean(cardId: string, suffix: string, fallback: boolean) {
    const raw = localStorage.getItem(storageKey(cardId, suffix));
    return raw === null ? fallback : raw === 'true';
  },
  string(cardId: string, suffix: string, fallback: string | null) {
    const raw = localStorage.getItem(storageKey(cardId, suffix));
    return raw ?? fallback;
  },
  json<T>(cardId: string, suffix: string, fallback: T) {
    const raw = localStorage.getItem(storageKey(cardId, suffix));
    if (!raw) return fallback;
    try {
      // Stored values used to be plain strings; keep backwards compatibility
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  },
  set(cardId: string, suffix: string, value: string) {
    localStorage.setItem(storageKey(cardId, suffix), value);
  },
};

export const TableCard = forwardRef<TableCardRef, TableCardProps>(({ data, cardId, disableAutoFit = false, initialIsTransposed }, ref) => {
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const [isResizing, setIsResizing] = useState<string | null>(null);
  const [isCalculatingWidths, setIsCalculatingWidths] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(() => storage.number(cardId, 'page-size', 10));
  const [isTransposed, setIsTransposed] = useState(() => {
    const stored = storage.string(cardId, 'transpose', null);
    if (stored !== null) return stored === 'true';
    return initialIsTransposed ?? false;
  });
  const [sortColumn, setSortColumn] = useState<string | null>(() => storage.string(cardId, 'sort-column', null));
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(() =>
    (storage.string(cardId, 'sort-direction', 'asc') as 'asc' | 'desc') || 'asc'
  );
  const [filters, setFilters] = useState<FiltersState>(() => storage.json(cardId, 'filters', {}));
  const [activeFilterColumn, setActiveFilterColumn] = useState<string | null>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const startXRef = useRef<number>(0);
  const startWidthRef = useRef<number>(0);

  const columns = useMemo(() => (data.length > 0 ? Object.keys(data[0]) : []), [data]);
  const pageSizeOptions = useMemo(() => [5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], []);

  useEffect(() => {
    storage.set(cardId, 'page-size', pageSize.toString());
  }, [cardId, pageSize]);

  useEffect(() => {
    storage.set(cardId, 'transpose', isTransposed.toString());
  }, [cardId, isTransposed]);

  useEffect(() => {
    if (sortColumn) {
      storage.set(cardId, 'sort-column', sortColumn);
    } else {
      localStorage.removeItem(storageKey(cardId, 'sort-column'));
    }
  }, [cardId, sortColumn]);

  useEffect(() => {
    storage.set(cardId, 'sort-direction', sortDirection);
  }, [cardId, sortDirection]);

  useEffect(() => {
    storage.set(cardId, 'filters', JSON.stringify(filters));
  }, [cardId, filters]);

  // Handle clicks outside filter popup
  useEffect(() => {
    if (!activeFilterColumn) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;

      // Don't close if clicking on the filter button itself
      if (target.closest('.filter-button')) return;

      // Don't close if clicking inside the popup
      if (target.closest('.filter-popup')) return;

      setActiveFilterColumn(null);
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [activeFilterColumn]);

  // Auto-fit columns when data changes before the user sees the table
  // Calculate auto-width for first column in transposed view
  const getFirstColumnAutoWidth = () => {
    if (!isTransposed || !data.length) return 'auto';
    const columns = Object.keys(data[0]);
    const maxLength = Math.max(...columns.map(col => col.length));
    // Estimate width based on character count (roughly 8px per character + padding)
    return Math.max(120, maxLength * 8 + 32) + 'px';
  };

  // Calculate optimal width for a column based on its content
  const calculateOptimalColumnWidth = useCallback((column: string): number => {
    if (!tableRef.current || isTransposed) return 150;

    const columnIndex = columns.indexOf(column);

    // Get header cell (first th in the column, not the filter row)
    const headerCell = tableRef.current.querySelector(`thead tr:first-child th:nth-child(${columnIndex + 1})`);

    let maxWidth = 0;

    // Measure header text width (exclude filter controls)
    if (headerCell) {
      // Get just the column name span, not the entire header with filter icons
      const columnNameSpan = headerCell.querySelector('span.truncate');
      if (columnNameSpan) {
        const temp = document.createElement('span');
        temp.style.visibility = 'hidden';
        temp.style.position = 'absolute';
        temp.style.whiteSpace = 'nowrap';
        temp.style.fontSize = window.getComputedStyle(columnNameSpan).fontSize;
        temp.style.fontFamily = window.getComputedStyle(columnNameSpan).fontFamily;
        temp.style.fontWeight = window.getComputedStyle(columnNameSpan).fontWeight;
        temp.textContent = columnNameSpan.textContent || '';
        document.body.appendChild(temp);
        maxWidth = Math.max(maxWidth, temp.offsetWidth);
        document.body.removeChild(temp);
      }
    }

    // Measure data cell widths - check all visible rows plus some buffer for accuracy
    const allDataCells = Array.from(tableRef.current.querySelectorAll(`tbody td:nth-child(${columnIndex + 1})`));
    // If we have many rows, sample them for performance, otherwise check all
    const cellsToCheck = allDataCells.length > 100 ?
      allDataCells.slice(0, 50).concat(allDataCells.slice(-50)) :
      allDataCells;

    cellsToCheck.forEach(cell => {
      // Get the inner div content, not the whole cell
      const contentDiv = cell.querySelector('div');
      const textContent = contentDiv ? contentDiv.textContent : cell.textContent;

      const temp = document.createElement('span');
      temp.style.visibility = 'hidden';
      temp.style.position = 'absolute';
      temp.style.whiteSpace = 'nowrap';
      temp.style.fontSize = window.getComputedStyle(cell).fontSize;
      temp.style.fontFamily = window.getComputedStyle(cell).fontFamily;
      temp.textContent = textContent || '';
      document.body.appendChild(temp);
      maxWidth = Math.max(maxWidth, temp.offsetWidth);
      document.body.removeChild(temp);
    });

    // Add padding (24px for cell padding) + filter button space (40px) + resize handle (8px)
    // Let content fully drive the size with no minimum constraint
    const contentWidth = maxWidth + 72;
    return contentWidth;
  }, [columns, data.length, isTransposed]);

  // Handle double-click to auto-resize column
  const handleDoubleClick = (e: React.MouseEvent, column: string) => {
    e.preventDefault();
    const optimalWidth = calculateOptimalColumnWidth(column);
    setColumnWidths(prev => ({
      ...prev,
      [column]: optimalWidth
    }));
  };

  // Fit all columns to their optimal width
  const fitAllColumns = useCallback(() => {
    if (isTransposed) return; // Don't auto-size in transposed mode

    const columnsToFit = columns;
    const newWidths: Record<string, number> = {};
    columnsToFit.forEach(column => {
      newWidths[column] = calculateOptimalColumnWidth(column);
    });

    // Set all widths at once to avoid race conditions
    setColumnWidths(prev => ({
      ...prev,
      ...newWidths
    }));
  }, [calculateOptimalColumnWidth, columns, isTransposed]);

  useLayoutEffect(() => {
    if (!tableRef.current || isTransposed || disableAutoFit || data.length === 0) {
      setIsCalculatingWidths(false);
      return;
    }

    setIsCalculatingWidths(true);
    fitAllColumns();
    setIsCalculatingWidths(false);
  }, [data.length, disableAutoFit, fitAllColumns, isTransposed]);

  // Expose fitAllColumns method through ref
  useImperativeHandle(ref, () => ({
    fitAllColumns
  }));

  // Handle column header click for sorting
  const handleColumnSort = (column: string) => {
    if (sortColumn === column) {
      // If clicking the same column, toggle direction
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      // If clicking a different column, set new column and default to ascending
      setSortColumn(column);
      setSortDirection('asc');
    }
    setCurrentPage(1); // Reset to first page when sorting
  };

  // Apply filter to a single value
  const applyFilter = (value: any, filter: ColumnFilter): boolean => {
    const stringValue = String(value || '').toLowerCase();
    const filterValue = filter.value.toLowerCase();

    switch (filter.type) {
      case 'contains':
        return stringValue.includes(filterValue);
      case 'not_contains':
        return !stringValue.includes(filterValue);
      case 'starts_with':
        return stringValue.startsWith(filterValue);
      case 'not_starts_with':
        return !stringValue.startsWith(filterValue);
      case 'ends_with':
        return stringValue.endsWith(filterValue);
      case 'not_ends_with':
        return !stringValue.endsWith(filterValue);
      case 'equals':
        return stringValue === filterValue;
      case 'not_equals':
        return stringValue !== filterValue;
      case 'is_not_empty':
        return value !== null && value !== undefined && String(value).trim() !== '';
    }
  };

  // Filter data function
  const activeFilters = useMemo(
    () => Object.entries(filters).filter(([_, filter]) => filter.type === 'is_not_empty' || filter.value.trim() !== ''),
    [filters]
  );

  const hasActiveFilters = activeFilters.length > 0;

  const filterData = useCallback(
    (dataToFilter: any[], cols: string[]) => {
      if (!hasActiveFilters) return dataToFilter;

      return dataToFilter.filter(item =>
        activeFilters.every(([column, filter]) => {
          let value;
          if (isTransposed) {
            const columnIndex = cols.indexOf(column);
            if (columnIndex === -1) return true;
            value = item[columnIndex];
          } else {
            value = item[column];
          }
          return applyFilter(value, filter);
        })
      );
    },
    [activeFilters, hasActiveFilters, isTransposed]
  );

  // Update filter for a specific column
  const updateFilter = (column: string, filterType: FilterType, filterValue: string) => {
    setFilters(prev => ({
      ...prev,
      [column]: { type: filterType, value: filterValue }
    }));
    setCurrentPage(1); // Reset to first page when filtering
  };

  // Clear filter for a specific column
  const clearFilter = (column: string) => {
    setFilters(prev => {
      const updated = { ...prev };
      delete updated[column];
      return updated;
    });
  };

  // Clear all filters
  const clearAllFilters = () => {
    setFilters({});
    setCurrentPage(1);
  };

  // Sort data function
  const sortData = useCallback(
    (dataToSort: any[], cols: string[]) => {
      if (!sortColumn) return dataToSort;

      return [...dataToSort].sort((a, b) => {
        let aValue;
        let bValue;

        if (isTransposed) {
          const columnIndex = cols.indexOf(sortColumn);
          if (columnIndex === -1) return 0;
          aValue = a[columnIndex];
          bValue = b[columnIndex];
        } else {
          aValue = a[sortColumn];
          bValue = b[sortColumn];
        }

        if (aValue === null || aValue === undefined) aValue = '';
        if (bValue === null || bValue === undefined) bValue = '';

        const aStr = String(aValue).toLowerCase();
        const bStr = String(bValue).toLowerCase();

        const aNum = parseFloat(aStr);
        const bNum = parseFloat(bStr);
        const bothNumeric = !Number.isNaN(aNum) && !Number.isNaN(bNum);

        const comparison = bothNumeric ? aNum - bNum : aStr.localeCompare(bStr);
        return sortDirection === 'desc' ? -comparison : comparison;
      });
    },
    [isTransposed, sortColumn, sortDirection]
  );

  const filteredData = useMemo(() => filterData(data, columns), [columns, data, filterData]);
  const sortedData = useMemo(() => sortData(filteredData, columns), [columns, filteredData, sortData]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedData = useMemo(() => sortedData.slice(startIndex, endIndex), [sortedData, startIndex, endIndex]);

  const transposedData = useMemo(() => {
    if (!isTransposed) return null;
    return {
      columns: ['Property', ...paginatedData.map((_, index) => `Record ${startIndex + index + 1}`)],
      rows: columns.map(column => [column, ...paginatedData.map(row => row[column])])
    };
  }, [columns, isTransposed, paginatedData, startIndex]);

  const filteredTransposedRows = useMemo(
    () => (isTransposed && transposedData ? filterData(transposedData.rows, transposedData.columns) : null),
    [filterData, isTransposed, transposedData]
  );

  const sortedTransposedRows = useMemo(
    () => (isTransposed && filteredTransposedRows ? sortData(filteredTransposedRows, transposedData!.columns) : filteredTransposedRows),
    [filteredTransposedRows, isTransposed, sortData, transposedData]
  );

  const displayColumns = isTransposed ? transposedData!.columns : columns;
  const displayRows = isTransposed ? (sortedTransposedRows || transposedData!.rows) : paginatedData;

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize);
    setCurrentPage(1); // Reset to first page when changing page size
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  };

  useEffect(() => {
    setCurrentPage(prev => Math.min(prev, totalPages));
  }, [totalPages]);

  const handleMouseDown = useCallback((e: React.MouseEvent, column: string) => {
    e.preventDefault();
    setIsResizing(column);
    startXRef.current = e.clientX;

    // Get the th element properly
    const th = e.currentTarget.closest('th') as HTMLTableHeaderCellElement;
    if (th) {
      startWidthRef.current = th.offsetWidth;
    }

    const handleMouseMoveLocal = (e: MouseEvent) => {
      if (!column) return;
      const diff = e.clientX - startXRef.current;
      const newWidth = Math.max(50, startWidthRef.current + diff);
      setColumnWidths(prev => ({ ...prev, [column]: newWidth }));
    };

    const handleMouseUpLocal = () => {
      setIsResizing(null);
      document.removeEventListener('mousemove', handleMouseMoveLocal);
      document.removeEventListener('mouseup', handleMouseUpLocal);
    };

    document.addEventListener('mousemove', handleMouseMoveLocal);
    document.addEventListener('mouseup', handleMouseUpLocal);
  }, []);

  // Early returns after all hooks are called
  if (data.length === 0) {
    return <div className="flex justify-center items-center h-full text-theme-text-secondary italic">No data returned from query</div>;
  }

  if (isCalculatingWidths) {
    return (
      <div className="flex justify-center items-center h-full">
        <LoadingSpinner size="large" />
      </div>
    );
  }

  return (
    <div className="h-full w-full flex flex-col">
      {/* Top Pagination Controls */}
      <PaginationControls
        position="top"
        startIndex={startIndex}
        endIndex={endIndex}
        totalItems={sortedData.length}
        originalTotalItems={data.length}
        isFiltered={hasActiveFilters}
        currentPage={currentPage}
        totalPages={totalPages}
        pageSize={pageSize}
        pageSizeOptions={pageSizeOptions}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        isTransposed={isTransposed}
        onTransposeChange={setIsTransposed}
        onFitAllColumns={fitAllColumns}
        hasActiveFilters={hasActiveFilters}
        onClearAllFilters={clearAllFilters}
      />

      <div className={`flex-1 ${isResizing ? 'select-none' : ''}`} style={{ cursor: isResizing ? 'col-resize' : 'auto', overflow: 'hidden' }}>
        <table ref={tableRef} className={`w-full border-collapse ${isTransposed ? 'table-auto' : 'table-fixed'} overflow-auto block`}>
          {!isTransposed && (
            <thead>
              <tr className="bg-theme-background-light">
                {displayColumns.map((column, index) => (
                  <th
                    key={column}
                    className="border border-theme-border p-2 text-left font-medium text-theme-text relative group transition-colors"
                    style={{ width: columnWidths[column] || 'auto' }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className="truncate cursor-pointer hover:text-theme-primary transition-colors"
                          onClick={() => handleColumnSort(column)}
                        >
                          {column}
                        </span>
                        {sortColumn === column && (
                          <span className="text-xs text-theme-text-secondary">
                            {sortDirection === 'asc' ? '↑' : '↓'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveFilterColumn(activeFilterColumn === column ? null : column);
                            }}
                            className={`filter-button text-xs px-2 py-1 rounded transition-colors ${filters[column]?.value
                              ? 'bg-theme-background border-2 border-green-500 text-theme-text hover:bg-theme-background-light'
                              : activeFilterColumn === column
                                ? 'bg-theme-primary text-white'
                                : 'bg-theme-background border border-theme-border text-theme-text hover:bg-theme-background-light'
                              }`}
                            title="Toggle filter"
                          >
                            🔍
                          </button>
                          {activeFilterColumn === column && (
                            <div className="filter-popup absolute top-full right-0 mt-1 bg-theme-border border-2 border-theme-border rounded-lg shadow-xl p-4 min-w-48 backdrop-blur-sm">
                              <div className="flex flex-col gap-3">
                                <select
                                  value={filters[column]?.type || 'contains'}
                                  onChange={(e) => updateFilter(column, e.target.value as FilterType, filters[column]?.value || '')}
                                  className="text-xs px-3 py-2 border border-theme-border rounded-md bg-theme-background text-theme-text focus:outline-none focus:border-theme-primary focus:ring-1 focus:ring-theme-primary w-full transition-colors"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <option value="contains">Contains</option>
                                  <option value="not_contains">Not Contains</option>
                                  <option value="starts_with">Starts With</option>
                                  <option value="not_starts_with">Not Starts With</option>
                                  <option value="ends_with">Ends With</option>
                                  <option value="not_ends_with">Not Ends With</option>
                                  <option value="equals">Equals</option>
                                  <option value="not_equals">Not Equals</option>
                                  <option value="is_not_empty">Is Not Empty</option>
                                </select>
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    placeholder={filters[column]?.type === 'is_not_empty' ? 'No value needed' : 'Filter...'}
                                    value={filters[column]?.value || ''}
                                    onChange={(e) => updateFilter(column, filters[column]?.type || 'contains', e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        setActiveFilterColumn(null);
                                      }
                                    }}
                                    disabled={filters[column]?.type === 'is_not_empty'}
                                    className={`text-xs px-3 py-2 border border-theme-border rounded-md bg-theme-background text-theme-text focus:outline-none focus:border-theme-primary focus:ring-1 focus:ring-theme-primary flex-1 transition-colors ${filters[column]?.type === 'is_not_empty' ? 'opacity-50 cursor-not-allowed bg-theme-background-light' : ''
                                      }`}
                                    onClick={(e) => e.stopPropagation()}
                                  />
                                  {filters[column]?.value && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        clearFilter(column);
                                        setActiveFilterColumn(null);
                                      }}
                                      className="text-xs px-3 py-2 text-red-600 hover:text-red-700 transition-colors border border-red-300 rounded-md hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:border-red-600 dark:hover:bg-red-900/20"
                                      title="Clear filter"
                                    >
                                      Clear
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      {index < displayColumns.length - 1 && (
                        <div
                          className="absolute right-0 top-0 w-1 h-full cursor-col-resize bg-transparent hover:bg-theme-primary opacity-0 group-hover:opacity-50 transition-opacity"
                          onMouseDown={(e) => handleMouseDown(e, column)}
                          onDoubleClick={(e) => handleDoubleClick(e, column)}
                          onClick={(e) => e.stopPropagation()}
                          title="Drag to resize, double-click to auto-fit"
                        />
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody className="table-striped">
            {isTransposed ? (
              displayRows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell: any, cellIndex: number) => (
                    <td
                      key={cellIndex}
                      className={`border border-theme-border p-2 text-theme-text ${cellIndex === 0 ? 'font-medium bg-theme-background-light' : (cellIndex === row.length - 1 ? '' : 'truncate')
                        }`}
                      style={cellIndex === 0 ? { width: getFirstColumnAutoWidth(), minWidth: '120px' } : {}}
                    >
                      <div className={cellIndex === 0 ? '' : (cellIndex === row.length - 1 ? 'break-words' : 'truncate')} title={String(cell ?? '')}>
                        {String(cell ?? '')}
                      </div>
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <>
                {displayRows.map((row: any, index: number) => (
                  <tr key={startIndex + index}>
                    {displayColumns.map((column, colIndex) => {
                      const isLastColumn = colIndex === displayColumns.length - 1;
                      return (
                        <td key={column} className={`border border-theme-border p-2 text-theme-text adaptive-content`} style={{ width: columnWidths[column] || 'auto' }}>
                          <div className={isLastColumn ? 'smart-wrap' : 'smart-truncate'} title={String(row[column] ?? '')}>
                            {String(row[column] ?? '')}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {/* Add empty rows to fill up to page size */}
                {Array.from({ length: Math.max(0, pageSize - displayRows.length) }).map((_, emptyIndex) => (
                  <tr key={`empty-${emptyIndex}`}>
                    {displayColumns.map((column, colIndex) => {
                      const isLastColumn = colIndex === displayColumns.length - 1;
                      return (
                        <td key={column} className={`border border-theme-border p-2 text-theme-text adaptive-content`} style={{ width: columnWidths[column] || 'auto' }}>
                          <div className={isLastColumn ? 'smart-wrap' : 'smart-truncate'}>&nbsp;</div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </>
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom Pagination Controls */}
      <PaginationControls
        position="bottom"
        startIndex={startIndex}
        endIndex={endIndex}
        totalItems={sortedData.length}
        originalTotalItems={data.length}
        isFiltered={hasActiveFilters}
        currentPage={currentPage}
        totalPages={totalPages}
        pageSize={pageSize}
        pageSizeOptions={pageSizeOptions}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        isTransposed={isTransposed}
        onTransposeChange={setIsTransposed}
        onFitAllColumns={fitAllColumns}
        hasActiveFilters={hasActiveFilters}
        onClearAllFilters={clearAllFilters}
      />
    </div>
  );
});
