"use client";

import { useState } from "react";
import { SearchableCombobox } from "@/components/searchable-combobox";

type SearchableSelectFieldProps = {
  name: string;
  label: string;
  value: string;
  options: Array<{ value: string; label: string; keywords?: string }>;
  placeholder?: string;
  fullWidth?: boolean;
  disabled?: boolean;
};

export function SearchableSelectField({
  name,
  label,
  value,
  options,
  placeholder,
  fullWidth = false,
  disabled = false,
}: SearchableSelectFieldProps) {
  const [selectedValue, setSelectedValue] = useState(value);

  return (
    <label className={fullWidth ? "full-width" : undefined}>
      {label}
      <input name={name} type="hidden" value={selectedValue} />
      <SearchableCombobox disabled={disabled} onChange={setSelectedValue} options={options} placeholder={placeholder || `Search ${label.toLowerCase()}`} value={selectedValue} />
    </label>
  );
}
