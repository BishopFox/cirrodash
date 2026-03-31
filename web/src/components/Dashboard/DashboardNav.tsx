import React, { useState, useRef } from 'react';
import { useDashboardStore } from '../../store/dashboardStore';
import { FilledButton, TextInput, IconButton } from '@neo4j-ndl/react';
import { XMarkIconOutline, PencilIconOutline, Bars3IconOutline, ArrowDownTrayIconOutline, ArrowUpTrayIconOutline, ArrowPathIconOutline } from '@neo4j-ndl/react/icons';
import './Dashboard.css';

// Context to manage edit mode across components
const EditModeContext = React.createContext<{
    isEditMode: boolean;
    setIsEditMode: (value: boolean) => void;
}>({
    isEditMode: false,
    setIsEditMode: () => { }
});

export const DashboardNavProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [isEditMode, setIsEditMode] = useState(false);

    return (
        <EditModeContext.Provider value={{ isEditMode, setIsEditMode }}>
            {children}
        </EditModeContext.Provider>
    );
};

const useEditMode = () => {
    const context = React.useContext(EditModeContext);
    if (!context) {
        throw new Error('useEditMode must be used within DashboardNavProvider');
    }
    return context;
};

export const DashboardNavHeader: React.FC = () => {
    const { exportConfig, importConfig, resetToDefault, addTab } = useDashboardStore();
    const { isEditMode, setIsEditMode } = useEditMode();
    const [isAddingTab, setIsAddingTab] = useState(false);
    const [newTabName, setNewTabName] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleAddTab = () => {
        if (newTabName.trim()) {
            addTab(newTabName.trim());
            setNewTabName('');
            setIsAddingTab(false);
        }
    };

    const handleExport = () => {
        exportConfig();
    };

    const handleImport = () => {
        fileInputRef.current?.click();
    };

    const handleReset = async () => {
        if (confirm('Are you sure you want to reset the dashboard to its default configuration? This will remove all modified tabs, cards, and help content.')) {
            await resetToDefault();
        }
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            await importConfig(file);
        } catch (error) {
            alert(error instanceof Error ? error.message : 'Import failed');
        } finally {
            // Reset file input
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    return (
        <div className="nav-header-section">
            {/* Import/Export/Reset buttons */}
            <div className="nav-header-buttons">
                <IconButton
                    size="small"
                    onClick={handleExport}
                    description="Export dashboard configuration as JSON"
                    className="flex-1"
                >
                    <ArrowDownTrayIconOutline className="w-4 h-4" />
                </IconButton>
                <IconButton
                    size="small"
                    onClick={handleImport}
                    description="Import dashboard configuration from JSON file"
                    className="flex-1"
                >
                    <ArrowUpTrayIconOutline className="w-4 h-4" />
                </IconButton>
                <IconButton
                    size="small"
                    onClick={handleReset}
                    description="Reset dashboard to default configuration"
                    className="flex-1 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                >
                    <ArrowPathIconOutline className="w-4 h-4" />
                </IconButton>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                />
            </div>

            {/* Edit mode toggle and add new tab section */}
            {isEditMode ? (
                <>
                    {isAddingTab ? (
                        <div className="nav-edit-form">
                            <TextInput
                                value={newTabName}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewTabName(e.target.value)}
                                placeholder="Dashboard name"
                                size="small"
                            />
                            <div className="nav-edit-buttons">
                                <FilledButton size="small" onClick={handleAddTab} className="flex-1">Add</FilledButton>
                                <FilledButton
                                    size="small"
                                    onClick={() => {
                                        setIsAddingTab(false);
                                        setNewTabName('');
                                    }}
                                    className="flex-1"
                                >
                                    Cancel
                                </FilledButton>
                            </div>
                        </div>
                    ) : (
                        <FilledButton
                            size="small"
                            onClick={() => setIsAddingTab(true)}
                            className="nav-button-full"
                        >
                            New Section
                        </FilledButton>
                    )}
                    <FilledButton
                        size="small"
                        onClick={() => {
                            setIsEditMode(false);
                            setIsAddingTab(false);
                            setNewTabName('');
                        }}
                        className="nav-button-done"
                    >
                        Done Editing
                    </FilledButton>
                </>
            ) : (
                <FilledButton
                    size="small"
                    onClick={() => setIsEditMode(true)}
                    className="nav-button-done"
                >
                    Edit Sections
                </FilledButton>
            )}
        </div>
    );
};

export const DashboardNavContent: React.FC = () => {
    const { config, setActiveTab, removeTab, renameTab, reorderTabs } = useDashboardStore();
    const { isEditMode } = useEditMode();
    const [editingTabId, setEditingTabId] = useState<string | null>(null);
    const [editingTabName, setEditingTabName] = useState('');
    const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

    const handleRenameTab = (tabId: string) => {
        if (editingTabName.trim()) {
            renameTab(tabId, editingTabName.trim());
            setEditingTabId(null);
            setEditingTabName('');
        }
    };

    const startEditing = (tabId: string, currentName: string) => {
        setEditingTabId(tabId);
        setEditingTabName(currentName);
    };

    const handleDragStart = (index: number) => {
        setDraggedIndex(index);
    };

    const handleDragEnter = (hoverIndex: number) => {
        if (draggedIndex !== null && draggedIndex !== hoverIndex) {
            reorderTabs(draggedIndex, hoverIndex);
            setDraggedIndex(hoverIndex);
        }
    };

    const handleDragEnd = () => {
        setDraggedIndex(null);
    };

    return (
        <>
            {config.tabs.map((tab, index) => (
                <div
                    key={tab.id}
                    className={`nav-item-common ${config.activeTabId === tab.id
                        ? 'bg-theme-primary text-white'
                        : 'hover:bg-theme-background-light'
                        } ${draggedIndex === index ? 'opacity-50 transform rotate-1' : 'opacity-100'
                        } side-nav-item group`}
                >
                    {editingTabId === tab.id ? (
                        <div className="nav-item-content" onClick={(e) => e.stopPropagation()}>
                            <input
                                type="text"
                                value={editingTabName}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingTabName(e.target.value)}
                                onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                                    if (e.key === 'Enter') {
                                        handleRenameTab(tab.id);
                                    } else if (e.key === 'Escape') {
                                        setEditingTabId(null);
                                        setEditingTabName('');
                                    }
                                }}
                                onBlur={() => handleRenameTab(tab.id)}
                                autoFocus
                                className="w-full px-2 py-1 text-sm border border-theme-border rounded bg-theme-background text-theme-text focus:outline-none focus:ring-2 focus:ring-theme-primary"
                            />
                        </div>
                    ) : (
                        <div className="flex items-center">
                            {/* Hamburger drag handle - only visible in edit mode */}
                            {isEditMode && (
                                <div
                                    className="nav-drag-handle"
                                    draggable
                                    onDragStart={(e) => {
                                        e.dataTransfer.effectAllowed = 'move';
                                        e.dataTransfer.setData('text/html', e.currentTarget.parentElement?.parentElement?.outerHTML || '');
                                        handleDragStart(index);
                                    }}
                                    onDragEnter={(e) => {
                                        e.preventDefault();
                                        handleDragEnter(index);
                                    }}
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        e.dataTransfer.dropEffect = 'move';
                                    }}
                                    onDragEnd={handleDragEnd}
                                    title="Drag to reorder dashboards"
                                >
                                    <Bars3IconOutline className="w-4 h-4 text-theme-text-secondary" />
                                </div>
                            )}
                            {/* Tab content */}
                            <button
                                onClick={() => setActiveTab(tab.id)}
                                className={`nav-item-button ${isEditMode ? 'edit-mode' : 'normal-mode'} text-theme-text group-hover:text-theme-text`}
                            >
                                <span className="text-sm font-medium whitespace-nowrap overflow-hidden text-ellipsis pr-2">
                                    {tab.name}
                                </span>
                                {/* Edit controls - only visible in edit mode */}
                                {isEditMode && (
                                    <div className="side-nav-actions flex-shrink-0">
                                        <IconButton
                                            size="small"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                startEditing(tab.id, tab.name);
                                            }}
                                            className="text-current"
                                            description="Edit tab name"
                                        >
                                            <PencilIconOutline className="w-3 h-3" />
                                        </IconButton>
                                        {config.tabs.length > 1 && (
                                            <IconButton
                                                size="small"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    removeTab(tab.id);
                                                }}
                                                className="text-current ml-1"
                                                description="Delete tab"
                                            >
                                                <XMarkIconOutline className="w-3 h-3" />
                                            </IconButton>
                                        )}
                                    </div>
                                )}
                            </button>
                        </div>
                    )}
                </div>
            ))}
        </>
    );
};