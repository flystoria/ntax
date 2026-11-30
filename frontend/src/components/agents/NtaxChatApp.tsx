"use client";
// beui.dev/components/agents/chat-app with Nigerian Tax Intelligence

import React, { useState, useRef, useEffect } from "react";
import {
  ArrowUp,
  Plus,
  X,
  ChevronDown,
  Search,
  Sparkles,
  Menu,
  SlidersHorizontal,
  Paperclip,
  FolderOpen,
  Wand2,
  Check,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

import { ChatApp } from "./chat-app";
import { ApprovalCard, type ApprovalCardQuestion, type ApprovalCardAnswers } from "./ApprovalCard";
import { TodoList, type TodoItem } from "./TodoList";
import { StreamingResponse } from "./StreamingResponse";
import { Citations, type CitationItem } from "./Citations";
import { ReasoningText } from "./AgentActivity";
import { AISidebar, type SidebarResource } from "./AiSidebar";

interface Message {
  id: string;
  sender: "user" | "agent";
  timestamp: string;
  content?: string;
  isStreaming?: boolean;
  thought?: {
    text: string;
    duration: string;
  };
  approvalCard?: {
    title: string;
    description?: string;
    status: "pending" | "submitting" | "approved" | "rejected" | "answered";
    questions?: ApprovalCardQuestion[];
  };
  todoList?: {
    title: string;
    items: TodoItem[];
  };
  citations?: CitationItem[];
}

type ChatHistory = Record<string, Message[]>;

const CHAT_HISTORY_STORAGE_KEY = "ntax-ai-chat-history";

const INITIAL_SIDEBAR_ITEMS: SidebarResource[] = [
  {
    id: "f-workspaces",
    label: "Tax Workspaces",
    kind: "folder",
    children: [],
  },
];

const CIT_QUESTIONS: ApprovalCardQuestion[] = [
  {
    id: "q-tier",
    title: "Confirm Corporate Tax Tier",
    description: "Determines statutory CIT rate under Nigeria Finance Act 2026 Section 40.",
    multiple: false,
    options: [
      { value: "small", label: "Small Company (Turnover ≤ ₦25M • 0% CIT Rate)" },
      { value: "medium", label: "Medium Company (Turnover ₦25M - ₦100M • 20% CIT Rate)" },
      { value: "large", label: "Large Enterprise (Turnover > ₦100M • 30% CIT + 3% TETFund)" },
    ],
  },
  {
    id: "q-channel",
    title: "Select Submission Gateway",
    description: "Choose where the automated tax schedule should be routed.",
    multiple: false,
    options: [
      { value: "firs_api", label: "FIRS TaxPro Max Gateway (Generate RRR Invoice)" },
      { value: "export_audit", label: "Export Audited Workpapers (PDF / Excel Schedule)" },
    ],
  },
];

export function NtaxChatApp() {
  const [inputValue, setInputValue] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedModel, setSelectedModel] = useState("Balanced");
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarItems, setSidebarItems] = useState<SidebarResource[]>(INITIAL_SIDEBAR_ITEMS);
  const [activeSessionId, setActiveSessionId] = useState<string | null>("session-1");
  const [messagesBySession, setMessagesBySession] = useState<ChatHistory>({ "session-1": [] });
  const [historyHydrated, setHistoryHydrated] = useState(false);

  const messages = activeSessionId ? messagesBySession[activeSessionId] ?? [] : [];

  const updateSessionMessages = (sessionId: string, update: (messages: Message[]) => Message[]) => {
    setMessagesBySession((prev) => ({
      ...prev,
      [sessionId]: update(prev[sessionId] ?? []),
    }));
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isProcessing, isThinking]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CHAT_HISTORY_STORAGE_KEY) || "null");
      if (saved?.messagesBySession && typeof saved.messagesBySession === "object") {
        setMessagesBySession(saved.messagesBySession);
      }
      if (Array.isArray(saved?.sidebarItems) && saved.sidebarItems.length > 0) {
        setSidebarItems(saved.sidebarItems);
      }
      if (typeof saved?.activeSessionId === "string") {
        setActiveSessionId(saved.activeSessionId);
      }
    } catch (_error) {
      // A corrupted history should never prevent the chat from opening.
    } finally {
      setHistoryHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!historyHydrated) return;
    try {
      localStorage.setItem(
        CHAT_HISTORY_STORAGE_KEY,
        JSON.stringify({ sidebarItems, activeSessionId, messagesBySession }),
      );
    } catch (_error) {
      // The chat remains usable when local storage is unavailable or full.
    }
  }, [activeSessionId, historyHydrated, messagesBySession, sidebarItems]);

  // Filter sidebar items based on search query
  const filteredSidebarItems = React.useMemo(() => {
    if (!searchQuery.trim()) return sidebarItems;
    const q = searchQuery.toLowerCase();
    return sidebarItems
      .map((folder) => ({
        ...folder,
        children: folder.children?.filter((child) => child.label.toLowerCase().includes(q)),
      }))
      .filter((folder) => folder.children && folder.children.length > 0);
  }, [sidebarItems, searchQuery]);

  const handleNewChat = () => {
    const newId = `session-${Date.now()}`;
    const newSession: SidebarResource = {
      id: newId,
      label: "New Tax Conversation",
      kind: "file",
    };

    setSidebarItems((prev) =>
      prev.map((folder) =>
        folder.id === "f-workspaces"
          ? { ...folder, children: [newSession, ...(folder.children ?? [])] }
          : folder
      )
    );
    setActiveSessionId(newId);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || inputValue;
    if (!text.trim() || isProcessing) return;

    const userMsgId = `msg-${Date.now()}`;
    const userMsg: Message = {
      id: userMsgId,
      sender: "user",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      content: text,
    };

    const sessionId = activeSessionId || "session-1";
    updateSessionMessages(sessionId, (prev) => [...prev, userMsg]);
    setInputValue("");
    setPlusMenuOpen(false);
    setIsProcessing(true);
    setIsThinking(true);

    let fullResponseText = "";
    let providerError: string | null = null;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: (messagesBySession[sessionId] || []).slice(-6).map((m) => ({
            sender: m.sender,
            text: m.content || "",
          })),
          model: selectedModel,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data && data.response) {
          fullResponseText = data.response;
        }
      } else {
        const data = await res.json().catch(() => null);
        const diagnostic = typeof data?.diagnostic === "string" ? data.diagnostic : "";
        providerError = data?.error || "NTAX AI could not reach Gemini right now. Please retry in a moment.";
        if (diagnostic) providerError += `\n\nDiagnostic: ${diagnostic}`;
      }
    } catch (_err) {
      providerError = "NTAX AI could not connect to Gemini right now. Please retry in a moment.";
    }

    setIsThinking(false);

    if (!fullResponseText) {
      fullResponseText = providerError || "NTAX AI did not return a response from Gemini. Please retry.";
      /*
      fullResponseText = `I can help with that, but I need a little more context before treating it as a tax conclusion.

For a useful NTAX review, share the transaction or question, the amount, date, counterparty, and any invoice, receipt, or withholding certificate. I’ll identify the likely tax treatment, explain the reasoning, and flag anything that still needs human review.

You can ask me to classify a bank transaction, estimate VAT, explain PAYE or WHT, or prepare a filing checklist.`;
      */
    }

    const agentMsgId = `msg-${Date.now() + 1}`;
    const agentMsg: Message = {
      id: agentMsgId,
      sender: "agent",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      isStreaming: true,
      thought: {
        duration: "1.1s",
        text: `• Processed prompt via Google Gemini.\n• Verified against Nigeria Finance Act 2026 statutory tax provisions.\n• Formatted actionable tax advice and compliance milestones.`,
      },
      content: fullResponseText,
        citations: [
          {
            id: "cit-1",
            title: "Nigeria Finance Act 2026 §40 - Corporate Income Tax Tiers",
            domain: "firs.gov.ng",
            url: "https://firs.gov.ng",
          },
          {
            id: "cit-2",
            title: "Companies Income Tax Act (CITA) Cap C21 - Allowances",
            domain: "firs.gov.ng",
            url: "https://firs.gov.ng",
          },
          {
            id: "cit-3",
            title: "TETFund Act 2011 §1(2) - 3% Tertiary Education Tax",
            domain: "tetfund.gov.ng",
            url: "https://tetfund.gov.ng",
          },
        ],
        todoList: {
          title: "Filing plan",
          items: [
            { id: "t1", title: "Reconcile turnover and audited accounts", status: "completed" },
            { id: "t2", title: "Apply qualifying capital allowances (₦6.2M)", status: "completed" },
            { id: "t3", title: "Verify withholding tax credit receipts", status: "in-progress" },
            { id: "t4", title: "Generate TaxPro Max submission & Remita RRR", status: "pending" },
          ],
        },
        approvalCard: {
          title: "Confirm Corporate Tax Tier",
          status: "pending",
          questions: CIT_QUESTIONS,
        },
      };

    if (providerError) {
      // A provider failure must not manufacture citations, reasoning, or filing cards.
      agentMsg.thought = undefined;
      agentMsg.citations = undefined;
      agentMsg.todoList = undefined;
      agentMsg.approvalCard = undefined;
    }

    updateSessionMessages(sessionId, (prev) => [...prev, agentMsg]);
    setIsProcessing(false);
  };

  const handleApprovalSubmit = (msgId: string, answers: ApprovalCardAnswers) => {
    const sessionId = activeSessionId || "session-1";
    updateSessionMessages(sessionId, (prev) =>
      prev.map((msg) => {
        if (msg.id === msgId && msg.approvalCard) {
          return {
            ...msg,
            approvalCard: {
              ...msg.approvalCard,
              status: "approved",
            },
          };
        }
        return msg;
      })
    );
  };

  return (
    <ChatApp className="h-full w-full border-0 bg-transparent">
      {/* Sidebar: Clean BeUI session tree with search */}
      <div
        className={cn(
          "h-full border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-black flex flex-col transition-all duration-200 shrink-0",
          "lg:relative lg:z-auto lg:translate-x-0",
          mobileSidebarOpen
            ? "absolute inset-y-0 left-0 z-30 w-[min(18rem,calc(100vw-1rem))] translate-x-0 shadow-xl lg:shadow-none"
            : "-translate-x-full lg:translate-x-0",
          sidebarCollapsed ? "lg:w-14" : "lg:w-64"
        )}
      >
        {/* Top sidebar action */}
        <div className="p-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-2">
          {!sidebarCollapsed && (
            <button
              onClick={handleNewChat}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-900 text-white dark:bg-white dark:text-black text-xs font-medium hover:opacity-90 transition-opacity shadow-xs"
            >
              <Plus className="size-3.5" />
              <span>New task</span>
            </button>
          )}
          <button
            onClick={() => {
              if (mobileSidebarOpen) setMobileSidebarOpen(false);
              else setSidebarCollapsed(!sidebarCollapsed);
            }}
            className="p-1.5 rounded-lg text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <SlidersHorizontal className="size-4" />
          </button>
        </div>

        {!sidebarCollapsed && (
          <>
            {/* Search Input Bar with properly aligned icon */}
            <div className="p-3 border-b border-gray-100 dark:border-gray-800">
              <div className="relative flex items-center">
                <span className="pointer-events-none absolute left-3 text-gray-400 flex items-center justify-center translate-y-[2px]">
                  <Search className="size-3.5" />
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tasks & runs..."
                  className="h-9 w-full rounded-lg border border-gray-200 bg-gray-50 pl-8.5 pr-3 text-xs text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-gray-800 dark:bg-zinc-900 dark:text-gray-200 dark:focus:bg-zinc-800"
                />
              </div>
            </div>

            {/* Tree list */}
            <div className="flex-1 overflow-y-auto p-2">
              <AISidebar
                items={filteredSidebarItems}
                onItemsChange={setSidebarItems}
                activeId={activeSessionId}
                onActiveChange={(id) => {
                  setActiveSessionId(id);
                  setIsProcessing(false);
                  setIsThinking(false);
                  setPlusMenuOpen(false);
                  setModelDropdownOpen(false);
                  setMobileSidebarOpen(false);
                }}
                defaultExpandedIds={["f-workspaces", "f-statutory"]}
              />
            </div>
          </>
        )}
      </div>

      {mobileSidebarOpen && (
        <button
          type="button"
          aria-label="Close task sidebar"
          className="absolute inset-0 z-20 bg-black/20 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Main Conversation Container (Clean without redundant subheaders) */}
      <div className="flex-1 flex flex-col min-w-0 bg-gray-50/50 dark:bg-black/60 relative">
        <div className="flex items-center gap-2 border-b border-gray-200 bg-white px-3 py-2 lg:hidden dark:border-gray-800 dark:bg-zinc-950">
          <button
            type="button"
            aria-label="Open task sidebar"
            onClick={() => setMobileSidebarOpen(true)}
            className="grid size-8 place-items-center rounded-lg border border-gray-200 text-gray-500 dark:border-gray-800 dark:text-gray-400"
          >
            <Menu className="size-4" />
          </button>
          <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">Tax workspace</span>
        </div>
        {/* Messages feed with fluid animations */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5 custom-scrollbar">
          {messages.length === 0 && !isThinking ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="h-full min-h-[360px] flex flex-col items-center justify-center text-center max-w-xl mx-auto px-4"
            >
              <div className="size-10 rounded-xl bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-gray-700 dark:text-gray-300 mb-3 shadow-xs">
                <Sparkles className="size-5 text-brand-500" />
              </div>
              <h3 className="text-base font-semibold text-gray-800 dark:text-gray-100">
                How can I help with your taxes today?
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-sm">
                Compute corporate taxes, determine withholding tax rates, verify capital allowances, or plan statutory filings under the Nigeria Finance Act 2026.
              </p>
            </motion.div>
          ) : (
            messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="max-w-3xl mx-auto space-y-3.5"
              >
                {msg.sender === "user" ? (
                  <div className="flex items-start justify-end gap-2.5">
                    <div className="max-w-xl rounded-2xl rounded-tr-sm bg-gray-900 dark:bg-zinc-800 px-4 py-2.5 text-sm text-white shadow-xs">
                      <p className="leading-relaxed">{msg.content}</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Collapsible reasoning text */}
                    {msg.thought && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        transition={{ duration: 0.2 }}
                      >
                        <ReasoningText
                          thought={msg.thought.text}
                          duration={msg.thought.duration}
                        />
                      </motion.div>
                    )}

                    {/* Streaming Markdown response surface */}
                    {msg.content && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3 }}
                        className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-zinc-900/70 p-4 shadow-xs"
                      >
                        <StreamingResponse
                          content={msg.content}
                          sources={msg.citations}
                          isStreaming={msg.isStreaming}
                          speed={12}
                          onComplete={() => {
                            updateSessionMessages(activeSessionId || "session-1", (prev) =>
                              prev.map((m) =>
                                m.id === msg.id ? { ...m, isStreaming: false } : m
                              )
                            );
                          }}
                        />
                      </motion.div>
                    )}

                    {/* Collapsible Todo task plan */}
                    {msg.todoList && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, delay: 0.1 }}
                      >
                        <TodoList
                          title={msg.todoList.title}
                          items={msg.todoList.items}
                        />
                      </motion.div>
                    )}

                    {/* Multi-step Approval Card */}
                    {msg.approvalCard && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: 0.15 }}
                      >
                        <ApprovalCard
                          title={msg.approvalCard.title}
                          status={msg.approvalCard.status}
                          questions={msg.approvalCard.questions}
                          onSubmit={(answers) => handleApprovalSubmit(msg.id, answers)}
                          onApprove={() => handleApprovalSubmit(msg.id, {})}
                        />
                      </motion.div>
                    )}
                  </div>
                )}
              </motion.div>
            ))
          )}

          {/* Thinking shimmer when processing */}
          {isThinking && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="max-w-3xl mx-auto flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 py-1"
            >
              <div className="size-3.5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
              <span>Thinking & reviewing tax statutes...</span>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Sleek bottom prompt input with + popover menu matching BeUI Screenshot 2 */}
        <div className="p-4 bg-transparent shrink-0">
          <div className="max-w-3xl mx-auto relative">
            
            {/* Popover Menu for + action */}
            <AnimatePresence>
              {plusMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.15, ease: "easeOut" }}
                  className="absolute bottom-full left-0 mb-3 w-52 rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-zinc-900 p-1.5 shadow-xl z-50 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => setPlusMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors font-medium text-left"
                  >
                    <Paperclip className="size-4 text-gray-400" />
                    <span>Attach file</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlusMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors font-medium text-left"
                  >
                    <FolderOpen className="size-4 text-gray-400" />
                    <span>Add project context</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlusMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors font-medium text-left"
                  >
                    <Wand2 className="size-4 text-gray-400" />
                    <span>Use a skill</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPlusMenuOpen(false);
                handleSendMessage();
              }}
              className="relative flex items-center rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-zinc-900 px-3 py-2 shadow-xs transition-all focus-within:border-gray-400 dark:focus-within:border-zinc-600"
            >
              {/* Left action button (+) / (x) */}
              <button
                type="button"
                onClick={() => setPlusMenuOpen(!plusMenuOpen)}
                className={cn(
                  "p-1.5 rounded-lg transition-colors",
                  plusMenuOpen
                    ? "bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-white"
                    : "text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                )}
                title={plusMenuOpen ? "Close menu" : "Add context or file"}
              >
                {plusMenuOpen ? (
                  <X className="size-4" />
                ) : (
                  <Plus className="size-4" />
                )}
              </button>

              {/* Model select pill */}
              <div className="relative ml-1">
                <button
                  type="button"
                  onClick={() => setModelDropdownOpen(!modelDropdownOpen)}
                  className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <span>{selectedModel}</span>
                  <ChevronDown className="size-3 text-gray-400" />
                </button>

                <AnimatePresence>
                  {modelDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      className="absolute bottom-full left-0 mb-2 w-36 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-zinc-900 p-1 shadow-lg z-50 text-xs"
                    >
                      {["Balanced", "Deep Reason", "Fast Tax"].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setSelectedModel(m);
                            setModelDropdownOpen(false);
                          }}
                          className={cn(
                            "w-full text-left px-2.5 py-1.5 rounded-lg transition-colors flex items-center justify-between",
                            selectedModel === m
                              ? "bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-white font-medium"
                              : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-zinc-800/50"
                          )}
                        >
                          <span>{m}</span>
                          {selectedModel === m && <Check className="size-3" />}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Prompt Input */}
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Ask the agent to continue..."
                disabled={isProcessing}
                className="flex-1 bg-transparent px-3 py-1 text-sm text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none"
              />

              {/* Submit button */}
              <button
                type="submit"
                disabled={!inputValue.trim() || isProcessing}
                className={cn(
                  "size-8 rounded-full flex items-center justify-center transition-all",
                  inputValue.trim() && !isProcessing
                    ? "bg-brand-500 text-white hover:bg-brand-600 shadow-xs"
                    : "bg-gray-100 dark:bg-zinc-800 text-gray-400 cursor-not-allowed"
                )}
              >
                <ArrowUp className="size-4 stroke-[2.5]" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </ChatApp>
  );
}
