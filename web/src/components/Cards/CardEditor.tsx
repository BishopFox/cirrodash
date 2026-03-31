import React, { useState } from 'react';
import { Card as CardType, CardType as CardTypeEnum } from '../../types';
import { useDashboardStore } from '../../store/dashboardStore';
import { neo4jService } from '../../services/neo4jService';
import {
  Dialog,
  TextInput,
  FilledButton,
  Banner
} from '@neo4j-ndl/react';
import { QueryEditor } from '../common/QueryEditor';

interface CardEditorProps {
  tabId: string;
  card?: CardType;
  onClose: () => void;
}

export const CardEditor: React.FC<CardEditorProps> = ({ tabId, card, onClose }) => {
  const { addCard, updateCard } = useDashboardStore();
  const [title, setTitle] = useState(card?.title || '');
  const [query, setQuery] = useState(card?.query || '');
  const [type, setType] = useState<CardTypeEnum>(card?.type || 'table');
  const [shortDescription, setShortDescription] = useState(card?.short_description || '');
  const [refreshInterval, setRefreshInterval] = useState(card?.refreshInterval?.toString() || '');
  const [testing, setTesting] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);
  const [testSuccess, setTestSuccess] = useState(false);

  const handleSave = () => {
    if (!title.trim() || !query.trim()) {
      return;
    }

    const cardData: CardType = {
      id: card?.id || crypto.randomUUID(),
      title: title.trim(),
      query: query.trim(),
      type,
      short_description: shortDescription.trim() || undefined,
      refreshInterval: refreshInterval ? parseInt(refreshInterval) : undefined
    };

    if (card) {
      updateCard(tabId, card.id, cardData);
    } else {
      addCard(tabId, cardData);
    }

    onClose();
  };

  const handleTestQuery = async () => {
    if (!query.trim()) return;

    setTesting(true);
    setTestError(null);
    setTestSuccess(false);

    try {
      await neo4jService.executeQuery(query);
      setTestSuccess(true);
      setTimeout(() => setTestSuccess(false), 3000);
    } catch (err) {
      setTestError(err instanceof Error ? err.message : 'Query test failed');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Dialog
      isOpen={true}
      onClose={onClose}
      size="large"
      className="card-editor-dialog"
    >
      <Dialog.Header>
        {card ? 'Edit Card' : 'Add New Card'}
      </Dialog.Header>

      <Dialog.Content className="flex flex-col gap-6 py-4">
        {testError && (
          <Banner
            variant="danger"
            isCloseable={true}
            onClose={() => setTestError(null)}
          >
            <Banner.Description>{testError}</Banner.Description>
          </Banner>
        )}

        {testSuccess && (
          <Banner
            variant="success"
            isCloseable={false}
          >
            <Banner.Description>Query executed successfully!</Banner.Description>
          </Banner>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor="card-title" className="font-medium text-sm text-theme-text">Title</label>
          <TextInput
            value={title}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)}
            placeholder="Enter card title"
            className="w-full"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="card-short-description" className="font-medium text-sm text-theme-text">Short Description (optional)</label>
          <TextInput
            value={shortDescription}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setShortDescription(e.target.value)}
            placeholder="Brief description shown in card header"
            className="w-full"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="card-type" className="font-medium text-sm text-theme-text">Visualization Type</label>
          <select
            id="card-type"
            value={type}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setType(e.target.value as CardTypeEnum)}
            className="w-full p-3 border border-theme-border rounded bg-theme-background text-theme-text focus:outline-none focus:border-theme-primary"
          >
            <option value="table">Table</option>
            <option value="count">Count</option>
          </select>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="card-query" className="font-medium text-sm text-theme-text">Cypher Query</label>
          <QueryEditor
            value={query}
            onChange={setQuery}
          />
          <FilledButton
            size="small"
            onClick={handleTestQuery}
            isLoading={testing}
            className="mt-2 self-start"
          >
            Test Query
          </FilledButton>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="refresh-interval" className="font-medium text-sm text-theme-text">Auto-refresh Interval (seconds, optional)</label>
          <input
            type="number"
            value={refreshInterval}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRefreshInterval(e.target.value)}
            placeholder="e.g., 30"
            className="w-full p-3 border border-theme-border rounded bg-theme-background text-theme-text focus:outline-none focus:border-theme-primary"
          />
        </div>
      </Dialog.Content>

      <Dialog.Actions>
        <FilledButton
          onClick={onClose}
        >
          Cancel
        </FilledButton>
        <FilledButton
          onClick={handleSave}
          isDisabled={!title.trim() || !query.trim()}
        >
          {card ? 'Save Changes' : 'Add Card'}
        </FilledButton>
      </Dialog.Actions>
    </Dialog>
  );
};
