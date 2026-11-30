"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
  type CSSProperties,
} from "react";
import { cn } from "@/lib/utils";

export interface AnimatedSidebarContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
}

const AnimatedSidebarContext = createContext<AnimatedSidebarContextValue | null>(null);

export function useAnimatedSidebar(): AnimatedSidebarContextValue {
  const context = useContext(AnimatedSidebarContext);
  if (!context) {
    throw new Error("useAnimatedSidebar must be used within an AnimatedSidebarProvider");
  }
  return context;
}

export interface AnimatedSidebarProviderProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function AnimatedSidebarProvider({
  open: controlledOpen,
  defaultOpen = true,
  onOpenChange,
  children,
  className,
  style,
}: AnimatedSidebarProviderProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange]
  );

  const toggle = useCallback(() => {
    setOpen(!open);
  }, [open, setOpen]);

  const value = useMemo(
    () => ({
      open,
      setOpen,
      toggle,
    }),
    [open, setOpen, toggle]
  );

  return (
    <AnimatedSidebarContext.Provider value={value}>
      <div
        style={style}
        data-sidebar-open={open}
        className={cn("relative flex h-full w-full", className)}
      >
        {children}
      </div>
    </AnimatedSidebarContext.Provider>
  );
}
