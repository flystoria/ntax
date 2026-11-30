"use client";
import React, { useState } from "react";
import { ChevronDown, Sparkles, Brain, CheckCircle2, Clock, Terminal, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export interface ActivityStep {
  id: string;
  label: string;
  status: "pending" | "running" | "completed" | "error";
  duration?: string;
  details?: string;
}

export interface AgentActivityProps {
  steps: ActivityStep[];
  isThinking?: boolean;
  totalDuration?: string;
  className?: string;
  defaultExpanded?: boolean;
}

export function AgentActivity({
  steps,
  isThinking = false,
  totalDuration,
  className,
  defaultExpanded = false,
}: AgentActivityProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  const completedSteps = steps.filter((s) => s.status === "completed").length;
  const currentStep = steps.find((s) => s.status === "running") || steps[steps.length - 1];

  return (
    <div
      className={cn(
        "rounded-xl border border-border/70 bg-muted/40 overflow-hidden text-xs transition-all duration-200",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-muted/70 transition-colors select-none"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-6 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20">
            {isThinking ? (
              <Brain className="size-3.5 animate-pulse text-primary" />
            ) : (
              <Sparkles className="size-3.5 text-primary" />
            )}
          </div>

          <div className="min-w-0">
            <span className="font-semibold text-foreground flex items-center gap-1.5 truncate">
              {isThinking ? "Autonomous Agent Reasoning..." : "Reasoning & Compliance Trace"}
              {totalDuration && (
                <span className="text-[10px] font-normal text-muted-foreground bg-background/50 px-1.5 py-0.5 rounded border border-border/40">
                  {totalDuration}
                </span>
              )}
            </span>
            {currentStep && (
              <p className="text-[11px] text-muted-foreground truncate">
                {isThinking ? currentStep.label : `${completedSteps} steps executed successfully`}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
            {completedSteps}/{steps.length}
          </span>
          <motion.div
            animate={{ rotate: isExpanded ? 180 : 0 }}
            transition={{ duration: 0.2 }}
          >
            <ChevronDown className="size-4 text-muted-foreground" />
          </motion.div>
        </div>
      </button>

      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="px-3.5 pb-3 pt-1 border-t border-border/40 space-y-2 font-mono text-[11px]"
          >
            {steps.map((step) => {
              const isDone = step.status === "completed";
              const isRunning = step.status === "running";
              const isErr = step.status === "error";

              return (
                <div
                  key={step.id}
                  className={cn(
                    "flex items-start gap-2.5 p-2 rounded-lg transition-colors",
                    isRunning && "bg-primary/5 border border-primary/20 text-primary",
                    isDone && "text-muted-foreground hover:bg-muted/50",
                    isErr && "bg-rose-500/10 text-rose-500 border border-rose-500/20"
                  )}
                >
                  <div className="mt-0.5 shrink-0">
                    {isDone ? (
                      <CheckCircle2 className="size-3.5 text-emerald-500" />
                    ) : isRunning ? (
                      <div className="size-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    ) : isErr ? (
                      <AlertCircle className="size-3.5 text-rose-500" />
                    ) : (
                      <Clock className="size-3.5 text-muted-foreground/60" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-foreground/90">{step.label}</span>
                      {step.duration && (
                        <span className="text-[10px] text-muted-foreground/70 shrink-0 font-sans">
                          {step.duration}
                        </span>
                      )}
                    </div>
                    {step.details && (
                      <p className="text-[10px] text-muted-foreground mt-0.5 leading-relaxed font-sans">
                        {step.details}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ReasoningText({
  thought,
  duration,
  className,
}: {
  thought: string;
  duration?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className={cn("my-2 text-xs", className)}>
      <button
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground font-medium transition-colors group"
      >
        <Brain className="size-3.5 text-primary group-hover:scale-110 transition-transform" />
        <span>Thought for {duration || "1.8s"}</span>
        <ChevronDown
          className={cn("size-3.5 transition-transform duration-200", open && "rotate-180")}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="mt-2 pl-3 border-l-2 border-primary/40 text-muted-foreground italic text-xs leading-relaxed whitespace-pre-wrap font-sans"
          >
            {thought}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
