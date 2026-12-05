import { Check, RotateCw } from 'lucide-react';
import { useState } from 'react';
import type { IFlashcardItem } from '@shared/domain';
import { Badge, Button, Panel, ToolWorkspace } from '@renderer/design-system';

export interface IFlashcardsScreenProps {
  readonly onBack: () => void;
}

export function FlashcardsScreen({ onBack }: IFlashcardsScreenProps): JSX.Element {
  const [cards, setCards] = useState<readonly IFlashcardItem[]>([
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
  ]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const card = cards[index] ?? cards[0];

  const toggleMastered = (): void => {
    if (!card) return;
    setCards((prev) =>
      prev.map((c) => (c.id === card.id ? { ...c, mastered: !c.mastered } : c)),
    );
  };

  return (
    <ToolWorkspace
      title="Flashcards"
      subtitle="Study cards generated from color highlights"
      onBack={onBack}
      actions={
        <Badge variant="neutral">
          {cards.filter((c) => c.mastered).length} / {cards.length} Mastered
        </Badge>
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
