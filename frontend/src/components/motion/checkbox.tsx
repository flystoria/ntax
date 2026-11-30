import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CheckboxProps {
  checked?: boolean;
  disabled?: boolean;
  label?: string;
  onCheckedChange?: (checked: boolean) => void;
  className?: string;
}

export function Checkbox({
  checked = false,
  disabled = false,
  label,
  onCheckedChange,
  className,
}: CheckboxProps) {
  return (
    <label
      className={cn(
        "flex items-center gap-2.5 cursor-pointer select-none rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100/70 dark:hover:bg-gray-800/60 transition-colors",
        disabled && "opacity-50 pointer-events-none",
        className
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onCheckedChange?.(!checked)}
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-all",
          checked
            ? "border-brand-500 bg-brand-500 text-white"
            : "border-gray-300 bg-transparent dark:border-gray-600"
        )}
      >
        {checked && <Check className="h-3 w-3 stroke-[3]" />}
      </button>
      {label && <span>{label}</span>}
    </label>
  );
}
