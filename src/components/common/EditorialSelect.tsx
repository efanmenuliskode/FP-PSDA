import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption<T extends string | number> {
  value: T;
  label: string;
}

interface EditorialSelectProps<T extends string | number> {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  prefix?: string;
  className?: string;
  buttonClassName?: string;
}

/**
 * Custom dark-mode dropdown guaranteeing crisp white-on-black contrast
 * across all OS/browser engines (avoids Windows Chromium native <select> quirks).
 */
export function EditorialSelect<T extends string | number>({
  value,
  options,
  onChange,
  ariaLabel,
  prefix,
  className = '',
  buttonClassName = '',
}: EditorialSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 border border-white/20 bg-[#0A0A0A] px-3 py-1.5 text-left text-xs font-bold text-white transition-colors hover:border-[#DF2531] focus:border-[#DF2531] focus:outline-none ${buttonClassName}`}
      >
        <span className="truncate">
          {prefix ? <span className="text-white/55">{prefix} </span> : null}
          {selected?.label}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#DF2531] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 right-0 top-full z-40 mt-1 min-w-[165px] overflow-hidden border border-[#DF2531]/70 bg-[#0A0A0A] py-1 shadow-2xl"
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <li key={String(opt.value)} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#DF2531] text-white'
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
