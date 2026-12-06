import { Check, RotateCw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { IDocumentTab, IFlashcardItem } from '@shared/domain';
import { Badge, Button, Panel, ToolWorkspace } from '@renderer/design-system';
import { useAnnotationStore } from '@renderer/features/annotations';

export interface IFlashcardsScreenProps {
  readonly activeTab?: IDocumentTab | null;
  readonly isRealPdf?: boolean;
  readonly onBack: () => void;
}

const DEFAULT_SAMPLE_CARDS: readonly IFlashcardItem[] = [
  {
    id: 'fc-1',
    front: 'What enforces Read vs Edit mode in PDF Studio?',
    back: 'ModeController in shared/domain rejects edit commands while in Read mode.',
    pageNumber: 1,
    color: 'yellow',
    mastered: false,
  },
  {
    id: 'fc-2',
    front: 'Why does PDF Studio use incremental saves for signed PDFs?',
    back: 'Appending updates preserves existing X.509 signature byte ranges.',
    pageNumber: 3,
    color: 'blue',
    mastered: true,
  },
];

export function FlashcardsScreen({
  activeTab,
  isRealPdf = false,
  onBack,
}: IFlashcardsScreenProps): JSX.Element {
  const { annotations } = useAnnotationStore();
  const [cards, setCards] = useState<readonly IFlashcardItem[]>(DEFAULT_SAMPLE_CARDS);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const loadCards = useCallback(async (): Promise<void> => {
    const docId = activeTab?.id;
    if (!docId || !isRealPdf || !window.pdfStudio?.extras) {
      setCards(DEFAULT_SAMPLE_CARDS);
      return;
    }
    const res = await window.pdfStudio.extras.listFlashcards(docId);
    if (res.ok && res.value.length > 0) {
      setCards(res.value);
    } else {
      const fromAnnots = annotations
        .filter((a) => a.documentId === docId && (a.quote.trim() || a.comment.trim()))
        .map((a) => ({
          id: `fc-${a.id}`,
          front: a.quote || `Page ${a.pageNumber} Highlight`,
          back: a.comment || `Marked on Page ${a.pageNumber} (${a.color})`,
          pageNumber: a.pageNumber,
          color: a.color,
          mastered: false,
        }));
      setCards(fromAnnots.length > 0 ? fromAnnots : DEFAULT_SAMPLE_CARDS);
    }
  }, [activeTab?.id, annotations, isRealPdf]);

  useEffect(() => {
    void loadCards();
  }, [loadCards]);

  const card = cards[index] ?? cards[0];

  const syncCards = async (next: readonly IFlashcardItem[]): Promise<void> => {
    setCards(next);
    if (activeTab?.id && isRealPdf && window.pdfStudio?.extras) {
      await window.pdfStudio.extras.saveFlashcards({
        documentId: activeTab.id,
        cards: [...next],
      });
    }
  };

  const generateFromHighlights = async (): Promise<void> => {
    const docId = activeTab?.id;
    const source = docId
      ? annotations.filter((a) => a.documentId === docId)
      : annotations;
    if (source.length === 0) return;

    const generated: IFlashcardItem[] = source.map((a) => ({
      id: `fc-${a.id}`,
      front: a.quote || `Highlight on page ${a.pageNumber}`,
      back: a.comment || `Note (${a.color}) from ${a.author}`,
      pageNumber: a.pageNumber,
      color: a.color,
      mastered: false,
    }));
    setIndex(0);
    setFlipped(false);
    await syncCards(generated);
  };

  const toggleMastered = (): void => {
    if (!card) return;
    const next = cards.map((c) => (c.id === card.id ? { ...c, mastered: !c.mastered } : c));
    void syncCards(next);
  };

  return (
    <ToolWorkspace
      title="Flashcards"
      subtitle="Spaced-repetition study cards generated from color highlights and persisted in SQLite"
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<Sparkles size={13} />}
            onClick={() => void generateFromHighlights()}
          >
            Sync Highlights
          </Button>
          <Badge variant="neutral">
            {cards.filter((c) => c.mastered).length} / {cards.length} Mastered
          </Badge>
        </div>
      }
    >
      {card ? (
        <div className="mx-auto max-w-xl space-y-4">
          <Panel className="p-6 text-center" scrollable={false}>
            <div className="mb-3 flex items-center justify-between">
              <Badge variant="neutral">Page {card.pageNumber}</Badge>
              <Badge variant={card.mastered ? 'accent' : 'outline'}>
                {card.mastered ? 'Mastered' : 'Learning'}
              </Badge>
            </div>

            <p className="min-h-[100px] py-4 text-md font-medium text-primary">
              {flipped ? card.back : card.front}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button
                variant="secondary"
                leadingIcon={<RotateCw size={14} />}
                onClick={() => setFlipped((f) => !f)}
              >
                {flipped ? 'Show Prompt' : 'Reveal Answer'}
              </Button>
              <Button
                variant="primary"
                leadingIcon={<Check size={14} />}
                onClick={toggleMastered}
              >
                {card.mastered ? 'Unmark Mastered' : 'Mark Mastered'}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setFlipped(false);
                  setIndex((i) => (i + 1) % cards.length);
                }}
              >
                Next Card
              </Button>
            </div>
          </Panel>
        </div>
      ) : null}
    </ToolWorkspace>
  );
}
