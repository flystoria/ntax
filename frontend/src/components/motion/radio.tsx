import * as React from "react";
import { cn } from "@/lib/utils";

interface RadioGroupContextValue {
  value: string;
  onValueChange: (val: string) => void;
}

const RadioGroupContext = React.createContext<RadioGroupContextValue | null>(null);

export function RadioGroup({
  value,
  onValueChange,
  children,
  className,
}: {
  value: string;
  onValueChange: (val: string) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <RadioGroupContext.Provider value={{ value, onValueChange }}>
      <div className={cn("grid gap-1", className)}>{children}</div>
    </RadioGroupContext.Provider>
  );
}

export function RadioGroupItem({
  value,
  label,
  disabled,
  className,
}: {
  value: string;
  label?: string;
  disabled?: boolean;
  className?: string;
}) {
  const ctx = React.useContext(RadioGroupContext);
  const isSelected = ctx?.value === value;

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
        role="radio"
        aria-checked={isSelected}
        disabled={disabled}
        onClick={() => ctx?.onValueChange(value)}
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-all",
          isSelected
            ? "border-brand-500 bg-brand-500 text-white"
            : "border-gray-300 bg-transparent dark:border-gray-600"
        )}
      >
        {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </button>
      {label && <span>{label}</span>}
    </label>
  );
}
