import { Search, X } from 'lucide-react';
import { forwardRef, type ChangeEvent } from 'react';
import { IconButton, Input, type IInputProps } from '@renderer/design-system/primitives';
import { cn, t } from '@renderer/lib';

export interface ISearchFieldProps extends Omit<IInputProps, 'onChange'> {
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly onClear?: () => void;
}

export const SearchField = forwardRef<HTMLInputElement, ISearchFieldProps>(function SearchField(
  { className, value, onValueChange, onClear, placeholder, ...props },
  ref,
) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    onValueChange(event.target.value);
  };

  const handleClear = (): void => {
    onValueChange('');
    onClear?.();
  };

  return (
    <div className={cn('relative flex w-full items-center', className)}>
      <Search
        size={14}
        aria-hidden="true"
        className="pointer-events-none absolute left-2.5 text-muted"
      />
      <Input
        ref={ref}
        type="search"
        value={value}
        onChange={handleChange}
        placeholder={placeholder ?? t('common.search')}
        className={cn('pl-8', value.length > 0 ? 'pr-8' : '')}
        {...props}
      />
      {value.length > 0 ? (
        <IconButton
          aria-label={t('common.clear')}
          size="sm"
          variant="ghost"
          onClick={handleClear}
          className="absolute right-0.5 h-7 w-7"
        >
          <X size={13} aria-hidden="true" />
        </IconButton>
      ) : null}
    </div>
  );
});
