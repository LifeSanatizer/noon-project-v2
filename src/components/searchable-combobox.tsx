"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronsUpDown } from "lucide-react";

type SearchableOption = {
  value: string;
  label: string;
  keywords?: string;
};

type SearchableComboboxProps = {
  options: SearchableOption[];
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
};

export function SearchableCombobox({
  options,
  value,
  onChange,
  placeholder = "Type to search",
  emptyLabel = "No matches found",
  disabled = false,
}: SearchableComboboxProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selectedOption = useMemo(() => options.find((option) => option.value === value) ?? null, [options, value]);
  const normalizedQuery = query.trim().toLowerCase();
  const filteredOptions = useMemo(
    () =>
      options.filter((option) => {
        if (!normalizedQuery) return true;
        const haystack = `${option.label} ${option.keywords || ""}`.toLowerCase();
        return haystack.includes(normalizedQuery);
      }),
    [normalizedQuery, options],
  );

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }

    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, []);


  return (
    <div className={`searchable-combobox ${disabled ? "searchable-combobox-disabled" : ""}`} ref={rootRef}>
      <button className="searchable-combobox-trigger" disabled={disabled} onClick={() => { setOpen((current) => { const next = !current; if (!next) setQuery(""); return next; }); }} type="button">
        <span>{selectedOption?.label || placeholder}</span>
        <ChevronsUpDown size={14} />
      </button>
      {open ? (
        <div className="searchable-combobox-popover">
          <input
            autoFocus
            className="searchable-combobox-input"
            onChange={(event) => setQuery(event.target.value)}
            placeholder={placeholder}
            value={query}
          />
          <div className="searchable-combobox-options">
            {filteredOptions.length === 0 ? <div className="searchable-combobox-empty">{emptyLabel}</div> : null}
            {filteredOptions.map((option) => (
              <button
                className={`searchable-combobox-option ${option.value === value ? "searchable-combobox-option-active" : ""}`}
                key={option.value}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                  setQuery("");
        setQuery("");
                }}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
