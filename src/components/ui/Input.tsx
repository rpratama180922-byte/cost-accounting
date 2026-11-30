import type { InputHTMLAttributes, SelectHTMLAttributes } from 'react';
import { Search } from 'lucide-react';
import type { CurrencyCode } from '../../types/domain.ts';

interface BaseFieldProps {
  label?: string;
  helperText?: string;
  error?: string;
  id?: string;
}

export interface TextInputProps
  extends InputHTMLAttributes<HTMLInputElement>,
    BaseFieldProps {}

const INPUT_BASE =
  'w-full h-10 rounded-md bg-canvas border border-subtle px-3 text-sm text-ink-primary placeholder:text-ink-muted transition-colors focus-visible:outline-none focus-visible:border-accent focus-visible:ring-1 focus-visible:ring-accent disabled:opacity-50';

export function TextInput({
  label,
  helperText,
  error,
  id,
  className = '',
  ...rest
}: TextInputProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-xs font-medium text-ink-secondary">
          {label}
        </label>
      )}
      <input
        id={id}
        className={`${INPUT_BASE} ${error ? 'border-negative focus-visible:border-negative focus-visible:ring-negative' : ''} ${className}`}
        {...rest}
      />
      {error ? (
        <p className="text-xs text-negative">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-ink-muted">{helperText}</p>
      ) : null}
    </div>
  );
}

export interface SearchInputProps extends Omit<TextInputProps, 'type'> {}

export function SearchInput({ className = '', ...rest }: SearchInputProps) {
  return (
    <div className="relative flex items-center">
      <Search className="w-4 h-4 text-ink-muted absolute left-3 pointer-events-none" aria-hidden="true" />
      <input
        type="search"
        className={`${INPUT_BASE} pl-9 ${className}`}
        {...rest}
      />
    </div>
  );
}

export interface CurrencyInputProps extends Omit<TextInputProps, 'type'> {
  currency: CurrencyCode;
}

export function CurrencyInput({
  currency,
  label,
  helperText,
  error,
  id,
  className = '',
  ...rest
}: CurrencyInputProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-xs font-medium text-ink-secondary">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <span className="absolute left-3 text-xs font-mono font-medium text-ink-secondary select-none">
          {currency.toUpperCase()}
        </span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          className={`${INPUT_BASE} pl-12 text-right font-mono tabular-nums ${error ? 'border-negative' : ''} ${className}`}
          {...rest}
        />
      </div>
      {error ? (
        <p className="text-xs text-negative">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-ink-muted">{helperText}</p>
      ) : null}
    </div>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectInputProps
  extends SelectHTMLAttributes<HTMLSelectElement>,
    BaseFieldProps {
  options: SelectOption[];
}

export function SelectInput({
  label,
  helperText,
  error,
  id,
  options,
  className = '',
  ...rest
}: SelectInputProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-xs font-medium text-ink-secondary">
          {label}
        </label>
      )}
      <select id={id} className={`${INPUT_BASE} ${className}`} {...rest}>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error ? (
        <p className="text-xs text-negative">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-ink-muted">{helperText}</p>
      ) : null}
    </div>
  );
}
