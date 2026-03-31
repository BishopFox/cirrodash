import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { FilledButton, Typography, Dialog } from '@neo4j-ndl/react';
import './HelpModal.css';

interface HelpModalProps {
    isOpen: boolean;
    onClose: () => void;
    cardId: string;
    cardTitle: string;
    cardType: string;
    cardHelp?: string; // Hardcoded help content from card definition
}

const getHelpStorageKey = (cardId: string) => `cirro-dash-card-help-${cardId}`;

const getDefaultHelpContent = (cardTitle: string) => {
    return `# ${cardTitle}

## Overview
This card displays the results of your Neo4j Cypher query.

## Attack Opportunities

## Risk`;
};

export const HelpModal: React.FC<HelpModalProps> = ({
    isOpen,
    onClose,
    cardId,
    cardTitle,
    cardType,
    cardHelp
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [helpContent, setHelpContent] = useState('');
    const [editContent, setEditContent] = useState('');

    // Load help content from localStorage or use default
    useEffect(() => {
        if (isOpen) {
            const stored = localStorage.getItem(getHelpStorageKey(cardId));
            // Priority: localStorage > hardcoded card help > generic default
            const content = stored || cardHelp || getDefaultHelpContent(cardTitle);
            setHelpContent(content);
            setEditContent(content);
        }
    }, [isOpen, cardId, cardType, cardTitle, cardHelp]);

    const handleSave = () => {
        localStorage.setItem(getHelpStorageKey(cardId), editContent);
        setHelpContent(editContent);
        setIsEditing(false);
    };

    const handleCancel = () => {
        setEditContent(helpContent);
        setIsEditing(false);
    };

    const handleReset = () => {
        if (confirm('Are you sure you want to reset the help content to default? This cannot be undone.')) {
            // Reset to hardcoded card help if available, otherwise use generic default
            const defaultContent = cardHelp || getDefaultHelpContent(cardTitle);
            setEditContent(defaultContent);
            setHelpContent(defaultContent);
            localStorage.setItem(getHelpStorageKey(cardId), defaultContent);
            setIsEditing(false);
        }
    };

    if (!isOpen) return null;

    return (
        <Dialog
            isOpen={isOpen}
            onClose={onClose}
            size="large"
            className={isEditing ? "help-modal-editing" : ""}
        >
            <div className="help-content">
                {isEditing ? (
                    <div className="help-edit-container">
                        <div className="help-edit-grid">
                            <div className="help-text-input">
                                <Typography variant="body-medium" className="text-theme-text mb-2 block">
                                    Edit help content:
                                </Typography>
                                <textarea
                                    value={editContent}
                                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditContent(e.target.value)}
                                    placeholder="Enter help content in Markdown format..."
                                    className="help-textarea"
                                />
                            </div>
                            <div className="help-preview">
                                <Typography variant="body-medium" className="text-theme-text mb-2 block">
                                    Preview:
                                </Typography>
                                <div className="help-preview-content">
                                    <div className="markdown-content">
                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{editContent}</ReactMarkdown>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="help-edit-buttons">
                            <FilledButton
                                size="small"
                                onClick={handleReset}
                            >
                                Reset to Default
                            </FilledButton>
                            <div className="flex gap-2">
                                <FilledButton
                                    size="small"
                                    onClick={handleCancel}
                                >
                                    Cancel
                                </FilledButton>
                                <FilledButton
                                    size="small"
                                    onClick={handleSave}
                                >
                                    Save Changes
                                </FilledButton>
                            </div>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="markdown-content">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{helpContent}</ReactMarkdown>
                        </div>
                        <div className="help-edit-buttons">
                            <div></div>
                            <div className="flex gap-2">
                                <FilledButton
                                    size="small"
                                    onClick={() => setIsEditing(true)}
                                >
                                    Edit Help
                                </FilledButton>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </Dialog>
    );
};