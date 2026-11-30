"use client";

import React, {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";

interface MorphPopoverContextType {
  open: boolean;
  setOpen: (open: boolean) => void;
  triggerRef: React.RefObject<HTMLDivElement | null>;
}

const MorphPopoverContext = createContext<MorphPopoverContextType | null>(null);

export interface MorphPopoverProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}

export function MorphPopover({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  children,
}: MorphPopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const triggerRef = useRef<HTMLDivElement | null>(null);

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const setOpen = (nextOpen: boolean) => {
    if (!isControlled) {
      setUncontrolledOpen(nextOpen);
    }
    onOpenChange?.(nextOpen);
  };

  return (
    <MorphPopoverContext.Provider value={{ open, setOpen, triggerRef }}>
      <div className="relative inline-block">{children}</div>
    </MorphPopoverContext.Provider>
  );
}

export function MorphPopoverTrigger({ children }: { children: ReactNode }) {
  const context = useContext(MorphPopoverContext);
  if (!context) return <>{children}</>;

  return (
    <div
      ref={context.triggerRef}
      onClick={(e) => {
        e.stopPropagation();
        context.setOpen(!context.open);
      }}
      className="inline-flex"
    >
      {children}
    </div>
  );
}

export interface MorphPopoverContentProps {
  children: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  radius?: number;
  className?: string;
}

export function MorphPopoverContent({
  children,
  side = "bottom",
  align = "end",
  sideOffset = 8,
  radius = 12,
  className,
}: MorphPopoverContentProps) {
  const context = useContext(MorphPopoverContext);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!context?.open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        context.triggerRef.current &&
        !context.triggerRef.current.contains(e.target as Node)
      ) {
        context.setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        context.setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [context]);

  if (!context) return null;

  return (
    <AnimatePresence>
      {context.open && (
        <motion.div
          ref={popoverRef}
          initial={{ opacity: 0, scale: 0.94, y: side === "bottom" ? -4 : 4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: side === "bottom" ? -4 : 4 }}
          transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
          style={{
            borderRadius: `${radius}px`,
            position: "absolute",
            zIndex: 9999,
            top: side === "bottom" ? `calc(100% + ${sideOffset}px)` : undefined,
            bottom: side === "top" ? `calc(100% + ${sideOffset}px)` : undefined,
            right: align === "end" ? 0 : undefined,
            left: align === "start" ? 0 : align === "center" ? "50%" : undefined,
            transform: align === "center" ? "translateX(-50%)" : undefined,
          }}
          className={cn(
            "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-xl backdrop-blur-md",
            className,
          )}
          onClick={(e) => e.stopPropagation()}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
