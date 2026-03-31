import React, { useMemo, useState, useCallback } from 'react';
import { useDashboardStore } from '../../store/dashboardStore';
import { Card } from '../Cards/Card';
import { CardEditor } from '../Cards/CardEditor';
import { FilledButton } from '@neo4j-ndl/react';
import './CardPanel.css';

export const TabPanel: React.FC = () => {
  const { config } = useDashboardStore();
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const activeTab = useMemo(
    () => config.tabs.find(t => t.id === config.activeTabId),
    [config.activeTabId, config.tabs]
  );

  if (!activeTab) {
    return null;
  }

  const handleAddCard = useCallback(() => {
    setIsEditorOpen(true);
  }, []);

  return (
    <div className="flex-1 overflow-auto p-8 md:p-4 relative">
      <div className="flex flex-col gap-6 w-full">
        {activeTab.cards.map((card) => (
          <Card
            key={card.id}
            card={card}
            tabId={activeTab.id}
          />
        ))}

        {activeTab.cards.length === 0 && (
          <div className="col-span-full text-center py-16 px-8 text-theme-text-secondary">
            <p>No cards yet. Add your first card to get started!</p>
          </div>
        )}

        <div className="flex justify-center mt-6">
          <FilledButton
            size="large"
            onClick={handleAddCard}
            className="flex items-center gap-2"
          >
            Add Card
          </FilledButton>
        </div>
      </div>

      {isEditorOpen && (
        <CardEditor
          tabId={activeTab.id}
          onClose={() => setIsEditorOpen(false)}
        />
      )}
    </div>
  );
};
