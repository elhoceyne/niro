import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { z } from "zod";
import { validateSchema } from "@/utils/validation.js";
import {
  ActionButton,
  FieldError,
  InlineSpinner,
  SafeBoundary,
} from "@/Components/Resilience";
import { usePublicAiChat } from "@/hooks/useAiAgent.js";

const chatMessageSchema = z.object({
  message: z
    .string({ required_error: "Please enter a message." })
    .trim()
    .min(1, "Please enter a message.")
    .max(1500, "Message cannot exceed 1500 characters."),
});

const DEFAULT_QUICK_PROMPTS = [
  { label: "Programs & Fees", prompt: "What academic programs and fees are available?" },
  { label: "Departments", prompt: "What departments does this school offer?" },
  { label: "Teachers", prompt: "Tell me about the teachers and instructors." },
  { label: "Library Store", prompt: "What books or resources are in the library?" },
  { label: "Workshops", prompt: "What upcoming dawarat or workshops are available?" },
];

function formatPromptLabel(promptText) {
  const lower = promptText.toLowerCase();
  if (lower.includes("department")) return "Departments";
  if (lower.includes("program") || lower.includes("fee") || lower.includes("level")) {
    return "Programs & Fees";
  }
  if (lower.includes("teacher") || lower.includes("instructor")) return "Teachers";
  if (lower.includes("library") || lower.includes("book") || lower.includes("store")) {
    return "Library Store";
  }
  if (lower.includes("dawarat") || lower.includes("workshop")) return "Workshops";
  if (lower.includes("contact") || lower.includes("school")) return "School Info";
  return promptText.length > 28 ? `${promptText.slice(0, 26).trim()}…` : promptText;
}

function buildQuickPromptChips(quickPrompts) {
  if (!Array.isArray(quickPrompts) || quickPrompts.length === 0) {
    return DEFAULT_QUICK_PROMPTS;
  }

  return quickPrompts
    .map((item) => {
      if (typeof item === "string" && item.trim()) {
        const prompt = item.trim();
        return { label: formatPromptLabel(prompt), prompt };
      }
      if (item && typeof item === "object" && typeof item.prompt === "string" && item.prompt.trim()) {
        const prompt = item.prompt.trim();
        return {
          label:
            typeof item.label === "string" && item.label.trim()
              ? item.label.trim()
              : formatPromptLabel(prompt),
          prompt,
        };
      }
      return null;
    })
    .filter(Boolean);
}

function getContrastTextColor(color) {
  if (typeof color !== "string") return "#ffffff";
  const hex = color.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(hex)) {
    return "#ffffff";
  }
  const fullHex =
    hex.length === 3
      ? hex
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : hex;
  const r = parseInt(fullHex.slice(0, 2), 16);
  const g = parseInt(fullHex.slice(2, 4), 16);
  const b = parseInt(fullHex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65 ? "#0f172a" : "#ffffff";
}

function formatRoutingBadge(routing) {
  if (!routing || typeof routing !== "object") return null;
  const totalTokens = Number(routing.total_tokens ?? 0);
  if (totalTokens === 0) {
    return "0-token instant";
  }
  const domains =
    Array.isArray(routing.domains) && routing.domains.length > 0
      ? routing.domains
      : [routing.decision || "general"];
  return `Routed: ${domains.join(", ")} • ${totalTokens} tok`;
}

function ChatDrawerContent({
  school,
  department,
  config,
  isConfigLoading,
  messages,
  sendMessage,
  resetChat,
  isSending,
  error,
  accentColor,
  accentTextColor,
  onClose,
}) {
  const [inputValue, setInputValue] = useState("");
  const [inputError, setInputError] = useState("");
  const messagesEndRef = useRef(null);

  const quickChips = useMemo(
    () => buildQuickPromptChips(config?.quick_prompts),
    [config?.quick_prompts]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, isSending]);

  const handleReset = () => {
    setInputError("");
    resetChat();
  };

  const handleChipClick = async (prompt) => {
    if (isSending) return;
    setInputError("");
    await sendMessage(prompt);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSending) return;

    const validation = validateSchema(chatMessageSchema, { message: inputValue });
    if (!validation.success) {
      setInputError(validation.fieldErrors.message || validation.message);
      return;
    }

    setInputError("");
    const textToSend = validation.data.message;
    setInputValue("");
    await sendMessage(textToSend);
  };

  const agentName = config?.name || "Campus AI Assistant";
  const scopeLabel = department?.name
    ? `${school.name} • ${department.name}`
    : school.name;

  return (
    <section
      aria-label={agentName}
      className="pointer-events-auto flex max-h-[78vh] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-border bg-surface text-foreground shadow-2xl sm:w-96"
    >
      {/* Header */}
      <header
        className="flex items-start justify-between gap-3 px-4 py-3.5"
        style={{ backgroundColor: accentColor, color: accentTextColor }}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <i className="fa-solid fa-robot text-xs" aria-hidden="true" />
            </span>
            <h2 className="truncate text-sm font-semibold">{agentName}</h2>
          </div>
          {scopeLabel && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-medium">
                <i className="fa-solid fa-graduation-cap text-[10px]" aria-hidden="true" />
                <span className="truncate">{school.name}</span>
              </span>
              {department?.name && (
                <span className="inline-flex max-w-full items-center truncate rounded-full bg-black/15 px-2 py-0.5 text-[11px] font-medium">
                  {department.name}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleReset}
            disabled={isSending}
            title="Start a new chat"
            className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1 text-[11px] font-medium transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <i className="fa-solid fa-rotate-right text-[10px]" aria-hidden="true" />
            <span>New chat</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI chat"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 transition hover:bg-white/25"
          >
            <i className="fa-solid fa-xmark text-sm" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-canvas/50 px-3.5 py-3.5">
        {isConfigLoading && messages.length === 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 text-xs text-muted">
            <InlineSpinner className="h-3.5 w-3.5 text-primary" />
            <span>Loading campus assistant...</span>
          </div>
        )}

        {!isConfigLoading && messages.length === 0 && (
          <div className="rounded-xl border border-border bg-surface px-3.5 py-3 text-xs text-muted">
            Ask a question about {department?.name || school.name} below, or pick a topic to begin.
          </div>
        )}

        {messages.map((msg) => {
          const isUser = msg.role === "user";
          const telemetryLabel = !isUser ? formatRoutingBadge(msg.routing) : null;
          const sources = !isUser && Array.isArray(msg.sources) ? msg.sources : [];

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
                  isUser
                    ? "rounded-br-sm"
                    : "rounded-bl-sm border border-border bg-surface text-foreground"
                }`}
                style={
                  isUser
                    ? { backgroundColor: accentColor, color: accentTextColor }
                    : undefined
                }
              >
                <p className="whitespace-pre-wrap break-words">{msg.content}</p>
              </div>

              {sources.length > 0 && (
                <div className="mt-1.5 flex max-w-[90%] flex-wrap gap-1.5">
                  {sources.map((src, idx) => {
                    const label = src?.title || src?.type || `Source ${idx + 1}`;
                    const url = typeof src?.url === "string" ? src.url.trim() : "";

                    if (!url) {
                      return (
                        <span
                          key={`${msg.id}-src-${idx}`}
                          className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 text-[11px] font-medium text-muted"
                        >
                          <i className="fa-solid fa-book-open text-[9px]" aria-hidden="true" />
                          <span>{label}</span>
                        </span>
                      );
                    }

                    if (/^https?:\/\//i.test(url)) {
                      return (
                        <a
                          key={`${msg.id}-src-${idx}`}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-primary transition hover:border-primary/40 hover:bg-primary/5"
                        >
                          <i className="fa-solid fa-arrow-up-right-from-square text-[9px]" aria-hidden="true" />
                          <span>{label}</span>
                        </a>
                      );
                    }

                    return (
                      <Link
                        key={`${msg.id}-src-${idx}`}
                        to={url}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-primary transition hover:border-primary/40 hover:bg-primary/5"
                      >
                        <i className="fa-solid fa-link text-[9px]" aria-hidden="true" />
                        <span>{label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}

              {telemetryLabel && (
                <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-surface-elevated px-1.5 py-0.5 text-[10px] font-medium text-muted">
                  <i
                    className={`fa-solid ${
                      msg.routing?.total_tokens === 0 ? "fa-bolt text-success" : "fa-route text-info"
                    } text-[9px]`}
                    aria-hidden="true"
                  />
                  <span>{telemetryLabel}</span>
                </span>
              )}
            </div>
          );
        })}

        {isSending && (
          <div className="flex items-start">
            <div
              role="status"
              aria-label="Assistant is typing"
              className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-border bg-surface px-3.5 py-2.5 text-xs text-muted shadow-xs"
            >
              <span className="flex items-center gap-1" aria-hidden="true">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.2s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.1s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" />
              </span>
              <span>Thinking...</span>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            <i className="fa-solid fa-circle-exclamation mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompt Chips */}
      {quickChips.length > 0 && (
        <div className="border-t border-border bg-surface px-3.5 py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {quickChips.map((chip) => (
              <button
                key={chip.prompt}
                type="button"
                disabled={isSending}
                onClick={() => handleChipClick(chip.prompt)}
                className="shrink-0 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-foreground transition hover:border-primary/40 hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Message Input */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="border-t border-border bg-surface px-3.5 py-2.5"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              if (inputError) setInputError("");
            }}
            maxLength={1500}
            placeholder="Ask a question..."
            aria-label="Ask a question"
            aria-invalid={inputError ? "true" : undefined}
            className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none"
          />
          <ActionButton
            type="submit"
            loading={isSending}
            aria-label="Send message"
            className="shrink-0 rounded-xl px-3 py-2"
            style={{ backgroundColor: accentColor, color: accentTextColor }}
          >
            <i className="fa-solid fa-paper-plane text-xs" aria-hidden="true" />
          </ActionButton>
        </div>
        <div className="flex items-center justify-between gap-2">
          <FieldError error={inputError} />
          {inputValue.length > 1200 && (
            <span className="ms-auto mt-1 text-[10px] text-muted">
              {inputValue.length}/1500
            </span>
          )}
        </div>
      </form>
    </section>
  );
}

export function SchoolAiChatWidget({ school, department = null }) {
  const [isOpen, setIsOpen] = useState(false);

  const {
    config,
    isConfigLoading,
    messages,
    sendMessage,
    resetChat,
    isSending,
    error,
  } = usePublicAiChat(school?.slug || null, department);

  if (!school?.slug || (config && config.enabled === false)) {
    return null;
  }

  const isBottomLeft = config?.widget_position === "bottom-left";
  const accentColor = config?.widget_color || school.primary_color || "#1d4ed8";
  const accentTextColor = getContrastTextColor(accentColor);
  const positionClass = isBottomLeft ? "bottom-5 start-5 items-start" : "bottom-5 end-5 items-end";

  return (
    <div
      className={`pointer-events-none fixed z-40 flex flex-col gap-3 ${positionClass}`}
    >
      {isOpen && (
        <SafeBoundary variant="inline" title="AI assistant unavailable">
          <ChatDrawerContent
            school={school}
            department={department}
            config={config}
            isConfigLoading={isConfigLoading}
            messages={messages}
            sendMessage={sendMessage}
            resetChat={resetChat}
            isSending={isSending}
            error={error}
            accentColor={accentColor}
            accentTextColor={accentTextColor}
            onClose={() => setIsOpen(false)}
          />
        </SafeBoundary>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close AI assistant" : `Open ${config?.name || "AI assistant"}`}
        className="pointer-events-auto inline-flex h-13 w-13 items-center justify-center rounded-full shadow-lg transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        style={{ backgroundColor: accentColor, color: accentTextColor }}
      >
        <i
          className={`fa-solid ${isOpen ? "fa-xmark text-lg" : "fa-comments text-lg"}`}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}

export default SchoolAiChatWidget;
