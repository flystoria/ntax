"use client";
// beui.dev/components/agents/todo-list

import React, { useState } from "react";
import { Check, CheckCircle2, Circle, Clock, ChevronDown, RotateCcw } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export interface TodoItem {
  id: string;
  title: string;
  description?: string;
  status: "pending" | "in-progress" | "completed" | "blocked";
  priority?: "low" | "medium" | "high";
  category?: string;
}

export interface TodoListProps {
  title?: string;
  items: TodoItem[];
  onItemToggle?: (id: string, completed: boolean) => void;
  className?: string;
  collapsible?: boolean;
}

export function TodoList({
  title = "Implementation plan",
  items: initialItems,
  onItemToggle,
  className,
  collapsible = true,
}: TodoListProps) {
  const [items, setItems] = useState<TodoItem[]>(initialItems);
  const [isOpen, setIsOpen] = useState(true);

  const completedCount = items.filter((i) => i.status === "completed").length;

  const toggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const nextStatus = item.status === "completed" ? "pending" : "completed";
          onItemToggle?.(id, nextStatus === "completed");
          return { ...item, status: nextStatus };
        }
        return item;
      })
    );
  };

  const handleReplay = (e: React.MouseEvent) => {
    e.stopPropagation();
    setItems((prev) =>
      prev.map((item) => ({
        ...item,
        status: "pending",
      }))
    );
  };

  return (
    <div
      className={cn(
        "w-full rounded-2xl border border-border/70 bg-card/60 dark:bg-zinc-900/60 p-3.5 text-sm transition-all duration-200 shadow-xs",
        className
      )}
    >
      {/* Header */}
      <div
        className={cn(
          "flex items-center justify-between gap-3 select-none",
          collapsible && "cursor-pointer"
        )}
        onClick={() => collapsible && setIsOpen(!isOpen)}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-5 rounded-full bg-emerald-500/10 text-emerald-500 dark:bg-emerald-500/20 flex items-center justify-center shrink-0">
            <Check className="size-3 stroke-[2.5]" />
          </div>
          <h4 className="font-medium text-sm text-foreground truncate">{title}</h4>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs tabular-nums text-muted-foreground">
            {completedCount}/{items.length}
          </span>
          {collapsible && (
            <ChevronDown
              className={cn(
                "size-4 text-muted-foreground transition-transform duration-200",
                isOpen && "rotate-180"
              )}
            />
          )}
        </div>
      </div>

      {/* Items */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="mt-3 space-y-1 pt-1 border-t border-border/40">
              {items.map((item, index) => {
                const isDone = item.status === "completed";
                const isInProgress = item.status === "in-progress";

                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.02 }}
                    onClick={() => toggleItem(item.id)}
                    className={cn(
                      "flex items-center gap-3 py-1.5 px-2 rounded-lg cursor-pointer transition-colors hover:bg-muted/40 group",
                      isDone ? "text-muted-foreground/80" : "text-foreground"
                    )}
                  >
                    <div className="shrink-0 flex items-center justify-center size-4">
                      {isDone ? (
                        <div className="size-4 rounded-full border border-emerald-500 bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                          <Check className="size-2.5 stroke-[2.5]" />
                        </div>
                      ) : isInProgress ? (
                        <div className="size-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                      ) : (
                        <Circle className="size-3.5 text-muted-foreground/40 group-hover:text-muted-foreground" />
                      )}
                    </div>

                    <span
                      className={cn(
                        "text-xs leading-5 font-normal transition-colors",
                        isDone && "text-muted-foreground line-through decoration-muted-foreground/40"
                      )}
                    >
                      {item.title}
                    </span>
                  </motion.div>
                );
              })}
            </div>

            <div className="mt-2.5 pt-2 flex items-center justify-start border-t border-border/30">
              <button
                type="button"
                onClick={handleReplay}
                className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
              >
                <RotateCcw className="size-3" />
                <span>Replay</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
