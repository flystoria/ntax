import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "secondary" | "ghost" | "outline";
  size?: "default" | "sm" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:pointer-events-none disabled:opacity-50",
          variant === "default" &&
            "bg-brand-500 text-white shadow-xs hover:bg-brand-600 dark:bg-brand-500 dark:hover:bg-brand-600",
          variant === "secondary" &&
            "bg-gray-100 text-gray-800 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700",
          variant === "ghost" &&
            "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800",
          variant === "outline" &&
            "border border-gray-300 bg-transparent hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800",
          size === "default" && "h-10 px-4 py-2 rounded-xl",
          size === "sm" && "h-8 px-3 text-xs rounded-lg",
          size === "icon" && "h-8 w-8 rounded-full",
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
