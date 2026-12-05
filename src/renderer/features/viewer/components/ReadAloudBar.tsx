import { Pause, Play, SkipBack, SkipForward, Volume2, X } from 'lucide-react';
import { useState } from 'react';
import { Badge, IconButton, Progress, Select } from '@renderer/design-system';

export interface IReadAloudBarProps {
  readonly documentTitle: string;
  readonly currentPage: number;
  readonly onClose: () => void;
}

export function ReadAloudBar({
  documentTitle,
  currentPage,
  onClose,
}: IReadAloudBarProps): JSX.Element {
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState('1.0');
  const [progress, setProgress] = useState(32);

  return (
    <div
      role="region"
      aria-label="Read Aloud player"
      className="flex items-center justify-between gap-3 border-b border-default bg-surface px-4 py-2 text-sm shadow-elevated"
    >
      <div className="flex items-center gap-2.5">
        <Volume2 size={16} className="text-primary" aria-hidden="true" />
        <span className="font-semibold text-primary">Read Aloud</span>
        <Badge variant="neutral">
          {documentTitle} • p.{currentPage}
        </Badge>
      </div>

      <div className="flex flex-1 max-w-md items-center gap-2">
        <IconButton
          aria-label="Previous paragraph"
          size="sm"
          onClick={() => setProgress((p) => Math.max(0, p - 15))}
        >
          <SkipBack size={14} />
        </IconButton>
        <IconButton
          aria-label={playing ? 'Pause reading' : 'Resume reading'}
          size="sm"
          variant="primary"
          onClick={() => setPlaying((prev) => !prev)}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
        </IconButton>
        <IconButton
          aria-label="Next paragraph"
          size="sm"
          onClick={() => setProgress((p) => Math.min(100, p + 15))}
        >
          <SkipForward size={14} />
        </IconButton>
        <Progress value={progress} size="sm" label="Speech progress" className="flex-1" />
      </div>

      <div className="flex items-center gap-2">
        <Select value={speed} onValueChange={setSpeed}>
          <Select.Trigger aria-label="Playback speed" size="sm" className="w-20">
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            <Select.Item value="0.75">0.75x</Select.Item>
            <Select.Item value="1.0">1.0x</Select.Item>
            <Select.Item value="1.25">1.25x</Select.Item>
            <Select.Item value="1.5">1.5x</Select.Item>
          </Select.Content>
        </Select>
        <IconButton aria-label="Close Read Aloud" size="sm" onClick={onClose}>
          <X size={14} />
        </IconButton>
      </div>
    </div>
  );
}
