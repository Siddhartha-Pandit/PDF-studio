import { Send, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, Spinner, Textarea } from '@renderer/design-system';
import { useAiStore } from '../store';

export interface IAiAssistantPanelProps {
  readonly documentTitle: string;
  readonly onJumpToPage: (pageNumber: number) => void;
}

export function AiAssistantPanel({
  documentTitle,
  onJumpToPage,
}: IAiAssistantPanelProps): JSX.Element {
  const { messages, busy, providerConfig, askQuestion } = useAiStore();
  const [prompt, setPrompt] = useState('');

  const submit = async (text: string): Promise<void> => {
    setPrompt('');
    await askQuestion(text, documentTitle);
  };

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <Sparkles size={13} />
          AI Assistant
        </span>
        <Badge variant="neutral">
          {providerConfig.provider} • {providerConfig.model}
        </Badge>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void submit('Summarize this document')}
        >
          Summarize
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void submit('List key security requirements')}
        >
          Key Points
        </Button>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className="rounded-control border border-default bg-surface p-2.5 text-xs"
          >
            <p className="mb-1 font-semibold text-primary">
              {msg.role === 'user' ? 'You' : 'Assistant'}
            </p>
            <p className="leading-relaxed text-secondary">{msg.text}</p>
            {msg.citations && msg.citations.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {msg.citations.map((cite, idx) => (
                  <Button
                    key={idx}
                    size="sm"
                    variant="subtle"
                    onClick={() => onJumpToPage(cite.pageNumber)}
                    className="h-6 px-2 text-xs"
                  >
                    p.{cite.pageNumber}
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
          onClick={() => void submit(prompt)}
          className="w-full"
        >
          Ask AI
        </Button>
      </div>
    </div>
  );
}
