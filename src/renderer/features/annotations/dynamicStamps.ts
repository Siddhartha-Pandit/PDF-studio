export interface IStampPresetOption {
  readonly value: string;
  readonly label: string;
  readonly dynamic: boolean;
}

export const STAMP_PRESETS: readonly IStampPresetOption[] = [
  { value: 'APPROVED', label: 'APPROVED', dynamic: false },
  { value: 'CONFIDENTIAL', label: 'CONFIDENTIAL', dynamic: false },
  { value: 'DRAFT', label: 'DRAFT', dynamic: false },
  { value: 'REVIEWED', label: 'REVIEWED', dynamic: false },
  { value: 'DYNAMIC:APPROVED', label: 'Dynamic: Approved (Date & Author)', dynamic: true },
  { value: 'DYNAMIC:REVIEWED', label: 'Dynamic: Reviewed (Date & Author)', dynamic: true },
  { value: 'DYNAMIC:RECEIVED', label: 'Dynamic: Received (Date & Author)', dynamic: true },
  { value: 'DYNAMIC:FINAL', label: 'Dynamic: Finalized (Date & Author)', dynamic: true },
];

export function isDynamicStampPreset(preset: string): boolean {
  return preset.startsWith('DYNAMIC:');
}

export function formatDynamicStampLabel(
  preset: string,
  author = 'You',
  now: Date = new Date(),
): string {
  if (!isDynamicStampPreset(preset)) {
    return preset;
  }
  const title = preset.replace(/^DYNAMIC:/, '').trim() || 'APPROVED';
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${title}\n${author} • ${yyyy}-${mm}-${dd} ${hh}:${min}`;
}
