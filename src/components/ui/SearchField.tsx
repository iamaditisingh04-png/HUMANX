"use client";

import { useId, type Ref } from "react";
import { AlertCircle, Search, X } from "lucide-react";

/**
 * Search input with a visible label above it and optional helper or error text below.
 * The placeholder is only ever an example, never the label.
 */
export function SearchField({
  label,
  value,
  onChange,
  example,
  helper,
  error,
  inputRef,
  className = "",
  maxLength = 80,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  example?: string;
  helper?: React.ReactNode;
  error?: string | null;
  inputRef?: Ref<HTMLInputElement>;
  className?: string;
  maxLength?: number;
}) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[12.5px] font-medium text-slate-300">
        {label}
      </label>
      <div
        className={`flex h-10 items-center gap-2 rounded-control border bg-ink-950 px-3 transition-colors focus-within:border-accent/60 ${error ? "border-error/60" : "border-line-strong"}`}
      >
        <Search size={14} aria-hidden className="shrink-0 text-slate-500" />
        <input
          ref={inputRef}
          id={id}
          value={value}
          maxLength={maxLength}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            // Escape clears the text first; pressed again it reaches the page.
            if (e.key === "Escape" && value) {
              e.stopPropagation();
              onChange("");
            }
          }}
          placeholder={example ? `e.g. ${example}` : undefined}
          aria-invalid={!!error}
          aria-describedby={helper || error ? `${id}-help` : undefined}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-slate-100 placeholder:text-slate-600 focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label={`Clear: ${label}`}
            className="-mr-1 grid h-7 w-7 place-items-center rounded-xs text-slate-500 hover:text-slate-200"
          >
            <X size={14} />
          </button>
        )}
      </div>
      {(error || helper) && (
        <p id={`${id}-help`} role={error ? "alert" : undefined} className={`mt-1.5 flex items-start gap-1.5 text-[12px] leading-snug ${error ? "text-red-200" : "text-slate-500"}`}>
          {error && <AlertCircle size={13} aria-hidden className="mt-px shrink-0" />}
          <span>{error ?? helper}</span>
        </p>
      )}
    </div>
  );
}
