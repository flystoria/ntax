import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps {
  value?: string;
  placeholder?: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
  className?: string;
  classNames?: {
    field?: string;
    input?: string;
  };
}

export function Input({
  value = "",
  placeholder,
  disabled,
  onChange,
  className,
  classNames,
}: InputProps) {
  return (
    <div className={cn("relative flex w-full items-center", className, classNames?.field)}>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.value)}
        className={cn(
          "w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:placeholder:text-gray-500 transition-all",
          classNames?.input
        )}
      />
    </div>
  );
}
