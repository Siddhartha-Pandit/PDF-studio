import { Database, Headphones, ListTree, Send, Sparkles, Square, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { AiDocumentRefInput } from '@shared/contracts';
import type { IAiCitation, IDocumentTab } from '@shared/domain';
import { Badge, Button, Checkbox, Spinner, Textarea } from '@renderer/design-system';
import { useAiStore } from '../store';

export interface IAiAssistantPanelProps {
  readonly documentId?: string | null;
  readonly documentTitle: string;
  readonly activeTab?: IDocumentTab | null;
  readonly openTabs?: readonly IDocumentTab[];
  readonly pdfjsSessionIds?: Readonly<Record<string, boolean>>;
  readonly onJumpToPage: (pageNumber: number) => void;
  readonly onJumpToCitation?: (citation: IAiCitation) => void;
}

function tabToAiDocRef(tab: IDocumentTab, isRealPdf: boolean): AiDocumentRefInput {
  const fallbackText = tab.pages
    .map((p) => `${p.title}\n${p.paragraphs.join(' ')}`)
    .join('\n\n')
    .trim();
  return {
    documentId: tab.id,
    title: tab.title,
    ...(isRealPdf && tab.filePath ? { filePath: tab.filePath } : {}),
    ...(!isRealPdf && fallbackText ? { fallbackText } : {}),
  };
}

export function AiAssistantPanel({
  documentId,
  documentTitle,
  activeTab,
  openTabs = [],
  pdfjsSessionIds = {},
  onJumpToPage,
  onJumpToCitation,
}: IAiAssistantPanelProps): JSX.Element {
  const {
    messages,
    busy,
    indexing,
    indexedChunkCounts,
    providerConfig,
    indexDocument,
    askQuestion,
    setActiveCitation,
  } = useAiStore();
  const [prompt, setPrompt] = useState('');
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const effectiveDocId = activeTab?.id ?? documentId ?? 'active-doc';
  const activeDocRef = useMemo<AiDocumentRefInput>(() => {
    if (activeTab) {
      return tabToAiDocRef(activeTab, Boolean(pdfjsSessionIds[activeTab.id]));
    }
    return { documentId: effectiveDocId, title: documentTitle };
  }, [activeTab, documentTitle, effectiveDocId, pdfjsSessionIds]);

  useEffect(() => {
    if (effectiveDocId && !selectedDocIds.includes(effectiveDocId)) {
      setSelectedDocIds((prev) => (prev.length === 0 ? [effectiveDocId] : prev));
    }
  }, [effectiveDocId, selectedDocIds]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const multiDocRefs = useMemo<readonly AiDocumentRefInput[]>(() => {
    if (openTabs.length === 0) return [activeDocRef];
    const chosen = openTabs.filter((t) => selectedDocIds.includes(t.id));
    if (chosen.length === 0) return [activeDocRef];
    return chosen.map((t) => tabToAiDocRef(t, Boolean(pdfjsSessionIds[t.id])));
  }, [activeDocRef, openTabs, pdfjsSessionIds, selectedDocIds]);

  const toggleDocSelection = (id: string): void => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const submit = async (
    text: string,
    task: 'qa' | 'summary' | 'outline' | 'audio' = 'qa',
  ): Promise<void> => {
    if (!text.trim()) return;
    setPrompt('');
    await askQuestion(text, documentTitle, {
      task,
      activeDoc: activeDocRef,
      multiDocs: multiDocRefs,
    });
  };

  const toggleAudioPlayback = (messageId: string, script: string): void => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    if (speakingId === messageId) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(script);
    utterance.rate = 1.02;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(messageId);
    window.speechSynthesis.speak(utterance);
  };

  const chunkCount = indexedChunkCounts[effectiveDocId];

  return (
    <div className="flex h-full flex-col gap-2.5 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <Sparkles size={13} />
          AI Assistant
        </span>
        <div className="flex items-center gap-1">
          {typeof chunkCount === 'number' ? (
            <Badge variant="subtle">{chunkCount} chunks</Badge>
          ) : null}
          <Badge variant="neutral">
            {providerConfig.provider} • {providerConfig.model}
          </Badge>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || indexing}
          leadingIcon={<Database size={12} />}
          onClick={() => void indexDocument(activeDocRef)}
        >
          {indexing ? 'Indexing...' : 'Index PDF'}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={busy}
          onClick={() => void submit('Summarize this document', 'summary')}
        >
          Summarize
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={busy}
          leadingIcon={<ListTree size={12} />}
          onClick={() => void submit('Generate section outline', 'outline')}
        >
          Outline
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={busy}
          leadingIcon={<Headphones size={12} />}
          onClick={() => void submit('Create audio overview', 'audio')}
        >
          Audio Overview
        </Button>
      </div>

      {openTabs.length > 1 ? (
        <div className="space-y-1 rounded-control border border-default bg-panel p-2 text-xs">
          <p className="font-medium text-muted">Multi-Document Scope ({multiDocRefs.length})</p>
          <div className="max-h-20 space-y-1 overflow-y-auto">
            {openTabs.map((tab) => (
              <label key={tab.id} className="flex cursor-pointer items-center gap-1.5 text-primary">
                <Checkbox
                  size="sm"
                  aria-label={`Include ${tab.title}`}
                  checked={selectedDocIds.includes(tab.id)}
                  onCheckedChange={() => toggleDocSelection(tab.id)}
                />
                <span className="truncate">{tab.title}</span>
              </label>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex-1 space-y-2.5 overflow-y-auto">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className="rounded-control border border-default bg-surface p-2.5 text-xs"
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="font-semibold text-primary">
                {msg.role === 'user' ? 'You' : 'Assistant'}
              </span>
              {msg.audioScript ? (
                <Button
                  size="sm"
                  variant="ghost"
                  leadingIcon={
                    speakingId === msg.id ? <Square size={11} /> : <Volume2 size={12} />
                  }
                  onClick={() => toggleAudioPlayback(msg.id, msg.audioScript ?? msg.text)}
                >
                  {speakingId === msg.id ? 'Stop Audio' : 'Play Audio'}
                </Button>
              ) : null}
            </div>
            <p className="whitespace-pre-line leading-relaxed text-secondary">{msg.text}</p>
            {msg.citations && msg.citations.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {msg.citations.map((cite, idx) => (
                  <Button
                    key={idx}
                    size="sm"
                    variant="subtle"
                    title={cite.excerpt}
                    onClick={() => {
                      setActiveCitation(cite);
                      if (onJumpToCitation) {
                        onJumpToCitation(cite);
                      } else {
                        onJumpToPage(cite.pageNumber);
                      }
                    }}
                    className="h-6 px-2 text-xs"
                  >
                    {cite.documentTitle ? `${cite.documentTitle.slice(0, 12)} • ` : ''}p.{cite.pageNumber}
                  </Button>
                ))}
              </div>
            ) : null}
          </div>
        ))}
        {busy ? (
          <div className="flex items-center gap-2 text-xs text-muted">
            <Spinner size="sm" tone="accent" />
            Generating cited answer...
          </div>
        ) : null}
      </div>

      <div className="space-y-2">
        <Textarea
          size="sm"
          aria-label="Ask AI about this PDF"
          placeholder={`Ask about ${documentTitle}...`}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <Button
          variant="primary"
          size="sm"
          disabled={!prompt.trim() || busy}
          leadingIcon={<Send size={13} />}
          onClick={() => void submit(prompt, 'qa')}
          className="w-full"
        >
          Ask AI
        </Button>
      </div>
    </div>
  );
}
