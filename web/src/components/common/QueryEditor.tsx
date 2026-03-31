import React, { useCallback, useEffect, useRef, useState } from 'react';
import Prism from 'prismjs';
import 'prismjs/themes/prism.css';
import 'prismjs/components/prism-cypher';
import { neo4jService } from '../../services/neo4jService';
import './QueryEditor.css';

interface QueryEditorProps {
  value: string;
  onChange: (value: string) => void;
  history?: string[];
}

const CYPHER_KEYWORDS = [
  'MATCH', 'OPTIONAL MATCH', 'WHERE', 'RETURN', 'WITH', 'UNWIND', 'ORDER BY',
  'SKIP', 'LIMIT', 'CREATE', 'MERGE', 'DELETE', 'DETACH DELETE', 'SET', 'REMOVE',
  'FOREACH', 'CALL', 'YIELD', 'UNION', 'UNION ALL',
  'AS', 'AND', 'OR', 'NOT', 'IN', 'IS NULL', 'IS NOT NULL', 'XOR',
  'STARTS WITH', 'ENDS WITH', 'CONTAINS', 'EXISTS', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
  'DISTINCT', 'ON CREATE', 'ON MATCH', 'LOAD CSV', 'FROM', 'HEADERS',
  'DESC', 'ASC', 'FIELDTERMINATOR', 'TRUE', 'FALSE', 'NULL',
];

const CYPHER_FUNCTIONS = [
  'count', 'collect', 'sum', 'avg', 'min', 'max', 'stDev', 'percentileDisc', 'percentileCont',
  'id', 'elementId', 'type', 'labels', 'keys', 'properties', 'nodes', 'relationships',
  'startNode', 'endNode', 'length', 'size', 'head', 'last', 'tail', 'range',
  'toString', 'toInteger', 'toFloat', 'toBoolean',
  'trim', 'ltrim', 'rtrim', 'replace', 'substring', 'left', 'right', 'split', 'reverse',
  'toLower', 'toUpper',
  'abs', 'ceil', 'floor', 'round', 'sign', 'rand', 'log', 'log10', 'exp', 'sqrt',
  'coalesce', 'timestamp', 'date', 'datetime', 'time', 'duration',
  'point', 'distance',
  'shortestPath', 'allShortestPaths',
  'reduce', 'filter', 'extract', 'any', 'all', 'none', 'single',
];

const CLOSING_PAIRS: Record<string, string> = {
  '(': ')',
  '[': ']',
  '{': '}',
  "'": "'",
  '"': '"',
  '`': '`',
};

interface SuggestionItem {
  text: string;
  kind: 'label' | 'reltype' | 'property' | 'keyword' | 'function';
}

type SuggestionContext = 'label' | 'reltype' | 'property' | 'general';

function detectContext(text: string, cursorPos: number): { context: SuggestionContext; prefix: string; label?: string } {
  const before = text.substring(0, cursorPos);

  // Inside `{...}` after a label → property context
  // Match patterns like `(n:Label{prop` or `(n:Label {prop` or `[r:TYPE{prop`
  // Also after a comma inside braces: `{a: 1, prop`
  const braceMatch = before.match(/\{[^}]*?(?:,\s*)?(\w*)$/);
  if (braceMatch) {
    // Verify we're inside an unclosed `{` (not past a `}`)
    let braceDepth = 0;
    for (let i = before.length - 1; i >= 0; i--) {
      if (before[i] === '}') braceDepth++;
      else if (before[i] === '{') {
        if (braceDepth === 0) {
          // Found the opening brace — look for a label before it
          const beforeBrace = before.substring(0, i);
          const labelMatch = beforeBrace.match(/:(\w+)\s*$/);
          return { context: 'property', prefix: braceMatch[1], label: labelMatch?.[1] };
        }
        braceDepth--;
      }
    }
  }

  // After a dot → property
  const dotMatch = before.match(/\.(\w*)$/);
  if (dotMatch) {
    return { context: 'property', prefix: dotMatch[1] };
  }

  // After `:` in `[...` → relationship type; after `:` in `(...` → label
  const colonMatch = before.match(/:(\w*)$/);
  if (colonMatch) {
    // Walk backwards to find whether we're inside ( or [
    let depth = 0;
    for (let i = before.length - colonMatch[0].length - 1; i >= 0; i--) {
      const ch = before[i];
      if (ch === ')' || ch === ']') depth++;
      else if (ch === '(' && depth === 0) return { context: 'label', prefix: colonMatch[1] };
      else if (ch === '[' && depth === 0) return { context: 'reltype', prefix: colonMatch[1] };
      else if ((ch === '(' || ch === '[') && depth > 0) depth--;
    }
    return { context: 'label', prefix: colonMatch[1] };
  }

  // General word
  const wordMatch = before.match(/(\w+)$/);
  return { context: 'general', prefix: wordMatch ? wordMatch[1] : '' };
}

export const QueryEditor: React.FC<QueryEditorProps> = ({ value, onChange, history }) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const [internalValue, setInternalValue] = useState(value);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [schema, setSchema] = useState<{ labels: string[]; relationshipTypes: string[]; propertyKeys: string[] }>({
    labels: [], relationshipTypes: [], propertyKeys: [],
  });

  // Fetch schema on mount and refetch periodically if empty
  useEffect(() => {
    let cancelled = false;
    const fetchSchema = async () => {
      if (neo4jService.isConnected()) {
        const s = await neo4jService.getSchema();
        if (!cancelled) setSchema(s);
      }
    };
    fetchSchema();

    // If schema is empty, retry every 2 seconds until we get it
    const interval = setInterval(() => {
      if (schema.labels.length === 0 && schema.relationshipTypes.length === 0) {
        fetchSchema();
      } else {
        clearInterval(interval);
      }
    }, 2000);

    return () => { cancelled = true; clearInterval(interval); };
  }, [schema.labels.length, schema.relationshipTypes.length]);

  const saveCursorPosition = () => {
    const selection = window.getSelection();
    if (!selection || !editorRef.current || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    const preCaretRange = range.cloneRange();
    preCaretRange.selectNodeContents(editorRef.current);
    preCaretRange.setEnd(range.startContainer, range.startOffset);
    return preCaretRange.toString().length;
  };

  const restoreCursorPosition = (position: number | null) => {
    if (position === null || !editorRef.current) return;
    const selection = window.getSelection();
    if (!selection) return;

    const walker = document.createTreeWalker(editorRef.current, NodeFilter.SHOW_TEXT);
    let currentPos = 0;
    let node = walker.nextNode();
    while (node) {
      const nodeLength = node.textContent?.length || 0;
      if (currentPos + nodeLength >= position) {
        const range = document.createRange();
        const offset = Math.min(Math.max(0, position - currentPos), nodeLength);
        range.setStart(node, offset);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
        break;
      }
      currentPos += nodeLength;
      node = walker.nextNode();
    }
  };

  const highlightAndRestore = (text: string, cursorPos: number | null) => {
    if (!editorRef.current) return;
    const highlighted = Prism.highlight(
      text,
      Prism.languages.cypher || Prism.languages.sql,
      'cypher'
    );
    editorRef.current.innerHTML = highlighted;
    setTimeout(() => restoreCursorPosition(cursorPos), 0);
  };

  const getCaretCoordinates = (): { top: number; left: number } | null => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0).cloneRange();
    range.collapse(true);
    const rect = range.getClientRects()[0];
    if (!rect || !editorRef.current) return null;
    const editorRect = editorRef.current.getBoundingClientRect();
    return {
      top: rect.bottom - editorRect.top,
      left: rect.left - editorRect.left,
    };
  };

  const computeSuggestions = useCallback((text: string, cursorPos: number, caretCoords?: { top: number; left: number } | null) => {
    const { context, prefix } = detectContext(text, cursorPos);
    if (!prefix && context === 'general') {
      setSuggestions([]);
      setMenuPosition(null);
      return;
    }

    const lowerPrefix = prefix.toLowerCase();
    let items: SuggestionItem[] = [];

    if (context === 'label') {
      items = schema.labels
        .filter(l => l.toLowerCase().startsWith(lowerPrefix))
        .map(l => ({ text: l, kind: 'label' as const }));
    } else if (context === 'reltype') {
      items = schema.relationshipTypes
        .filter(t => t.toLowerCase().startsWith(lowerPrefix))
        .map(t => ({ text: t, kind: 'reltype' as const }));
    } else if (context === 'property') {
      items = schema.propertyKeys
        .filter(p => p.toLowerCase().startsWith(lowerPrefix))
        .map(p => ({ text: p, kind: 'property' as const }));
    } else {
      const kw = CYPHER_KEYWORDS
        .filter(k => k.toLowerCase().startsWith(lowerPrefix))
        .map(k => ({ text: k, kind: 'keyword' as const }));
      const fn = CYPHER_FUNCTIONS
        .filter(f => f.toLowerCase().startsWith(lowerPrefix))
        .map(f => ({ text: f, kind: 'function' as const }));
      const lb = schema.labels
        .filter(l => l.toLowerCase().startsWith(lowerPrefix))
        .map(l => ({ text: l, kind: 'label' as const }));
      items = [...kw, ...fn, ...lb];
    }

    items = items.slice(0, 12);
    setSuggestions(items);
    setSelectedIndex(0);

    if (items.length > 0) {
      const coords = caretCoords ?? getCaretCoordinates();
      setMenuPosition(coords);
    } else {
      setMenuPosition(null);
    }
  }, [schema]);

  const applySuggestion = useCallback((item: SuggestionItem) => {
    if (!editorRef.current) return;
    const text = editorRef.current.textContent || '';
    const cursorPos = saveCursorPosition() || text.length;
    const detected = detectContext(text, cursorPos);

    const before = text.substring(0, cursorPos - detected.prefix.length);
    const after = text.substring(cursorPos);
    let suffix = '';
    if (item.kind === 'function') {
      suffix = '(';
    } else if (item.kind === 'property' && detected.label) {
      // Inside {}, add `: ` after property name
      suffix = ': ';
    }
    const newText = before + item.text + suffix + after;
    const newCursor = before.length + item.text.length + suffix.length;

    setInternalValue(newText);
    onChange(newText);
    highlightAndRestore(newText, newCursor);
    setSuggestions([]);
    setMenuPosition(null);
  }, [onChange]);

  useEffect(() => {
    if (value !== internalValue && editorRef.current) {
      const cursorPosition = saveCursorPosition();
      highlightAndRestore(value, cursorPosition);
      setInternalValue(value);
    }
  }, [value, internalValue]);

  useEffect(() => {
    if (editorRef.current && !editorRef.current.innerHTML) {
      highlightAndRestore(value, null);
    }
  }, []);

  const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
    const text = e.currentTarget.textContent || '';
    setInternalValue(text);
    setHistoryIndex(-1);

    const cursorPosition = saveCursorPosition();
    const caretCoords = getCaretCoordinates();
    highlightAndRestore(text, cursorPosition);
    onChange(text);

    if (cursorPosition !== null) {
      setTimeout(() => computeSuggestions(text, cursorPosition, caretCoords), 0);
    }
  };

  const dismissSuggestions = () => {
    setSuggestions([]);
    setMenuPosition(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // Ctrl+Enter / Cmd+Enter → dismiss suggestions and let parent handle run
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      dismissSuggestions();
      return;
    }

    // Handle suggestion navigation
    if (suggestions.length > 0 && menuPosition) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(i => (i + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(i => (i - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.ctrlKey && !e.metaKey)) {
        if (suggestions[selectedIndex]) {
          e.preventDefault();
          applySuggestion(suggestions[selectedIndex]);
          return;
        }
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        dismissSuggestions();
        return;
      }
    }

    // Tab inserts spaces when no suggestions
    if (e.key === 'Tab') {
      e.preventDefault();
      document.execCommand('insertText', false, '  ');
      return;
    }

    // History navigation with up/down arrows (only when no suggestions open)
    if (history && history.length > 0 && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      const text = editorRef.current?.textContent || '';
      const cursorPos = saveCursorPosition() ?? 0;
      const lines = text.split('\n');

      if (e.key === 'ArrowUp') {
        // Navigate history if cursor is on the first line
        const firstLineEnd = lines[0]?.length ?? 0;
        if (cursorPos <= firstLineEnd) {
          e.preventDefault();
          const newIndex = Math.min(historyIndex + 1, history.length - 1);
          setHistoryIndex(newIndex);
          const historyQuery = history[newIndex];
          setInternalValue(historyQuery);
          onChange(historyQuery);
          highlightAndRestore(historyQuery, 0);
          return;
        }
      }

      if (e.key === 'ArrowDown') {
        // Navigate history if cursor is on the last line
        const lastLineStart = text.length - (lines[lines.length - 1]?.length ?? 0);
        if (cursorPos >= lastLineStart) {
          e.preventDefault();
          if (historyIndex <= 0) {
            setHistoryIndex(-1);
            setInternalValue('');
            onChange('');
            highlightAndRestore('', 0);
          } else {
            const newIndex = historyIndex - 1;
            setHistoryIndex(newIndex);
            const historyQuery = history[newIndex];
            setInternalValue(historyQuery);
            onChange(historyQuery);
            highlightAndRestore(historyQuery, historyQuery.length);
          }
          return;
        }
      }
    }

    // Auto-close brackets and quotes
    const closing = CLOSING_PAIRS[e.key];
    if (closing) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        // For quotes, don't auto-close if the next char is the same quote
        if (e.key === closing) {
          const text = editorRef.current?.textContent || '';
          const pos = saveCursorPosition();
          if (pos !== null && text[pos] === closing) {
            e.preventDefault();
            restoreCursorPosition(pos + 1);
            return;
          }
        }

        // Don't auto-close if text is selected
        if (!sel.isCollapsed) return;

        e.preventDefault();
        // Insert the pair, then the handleInput re-highlight will fire.
        // We record where the cursor should end up (between the pair).
        const pos = saveCursorPosition();
        document.execCommand('insertText', false, e.key + closing);
        // After insertText, cursor is after closing char. Move it back one.
        if (pos !== null) {
          // pos was before insertion; after inserting 2 chars, cursor should be at pos+1
          setTimeout(() => restoreCursorPosition(pos + 1), 0);
        }
      }
    }
  };

  return (
    <div className="query-editor-container">
      <div
        ref={editorRef}
        className="query-editor"
        contentEditable
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onBlur={() => setTimeout(dismissSuggestions, 150)}
        data-placeholder="MATCH (n) RETURN n LIMIT 25"
        spellCheck={false}
        suppressContentEditableWarning={true}
      />
      {suggestions.length > 0 && menuPosition && (
        <div
          className="autocomplete-menu"
          style={{ top: menuPosition.top, left: menuPosition.left }}
        >
          {suggestions.map((item, i) => (
            <div
              key={item.text + item.kind}
              className={`autocomplete-item ${i === selectedIndex ? 'selected' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); applySuggestion(item); }}
              onMouseEnter={() => setSelectedIndex(i)}
            >
              <span className={`autocomplete-badge autocomplete-badge-${item.kind}`}>
                {item.kind === 'label' ? 'L' :
                 item.kind === 'reltype' ? 'R' :
                 item.kind === 'property' ? 'P' :
                 item.kind === 'function' ? 'ƒ' : 'K'}
              </span>
              <span className="autocomplete-text">{item.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
