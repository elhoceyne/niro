import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  Link2,
  MessageSquare,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { validateSchema } from "@/utils/validation.js";
import { usePublicAiChat } from "@/hooks/useAiAgent.js";
import {
  ActionButton,
  FieldError,
  InlineSpinner,
  SafeBoundary,
} from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";

function renderInlineMarkdown(text, keyPrefix) {
  const parts = String(text ?? "").split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="rounded-md bg-md-surface-container px-1.5 py-0.5 font-mono text-xs text-primary"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
  });
}

function renderMarkdownContent(text) {
  const lines = String(text ?? "").split(/\r?\n/);
  const blocks = [];
  let listType = null;
  let listItems = [];

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push({ type: listType, items: listItems });
    listType = null;
    listItems = [];
  };

  for (const rawLine of lines) {
    const bulletMatch = rawLine.match(/^\s*[*-]\s+(.*)$/);
    const orderedMatch = rawLine.match(/^\s*\d+\.\s+(.*)$/);

    if (bulletMatch) {
      if (listType && listType !== "ul") flushList();
      listType = "ul";
      listItems.push(bulletMatch[1]);
    } else if (orderedMatch) {
      if (listType && listType !== "ol") flushList();
      listType = "ol";
      listItems.push(orderedMatch[1]);
    } else {
      flushList();
      if (rawLine.trim() !== "") {
        blocks.push({ type: "p", text: rawLine });
      }
    }
  }
  flushList();

  if (blocks.length === 0) {
    return <p className="whitespace-pre-wrap break-words">{text}</p>;
  }

  return (
    <div className="space-y-1.5 break-words">
      {blocks.map((block, bIdx) => {
        if (block.type === "ul") {
          return (
            <ul key={`b-${bIdx}`} className="list-disc space-y-1 ps-4">
              {block.items.map((item, iIdx) => (
                <li key={`b-${bIdx}-i-${iIdx}`}>{renderInlineMarkdown(item, `b-${bIdx}-${iIdx}`)}</li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={`b-${bIdx}`} className="list-decimal space-y-1 ps-4">
              {block.items.map((item, iIdx) => (
                <li key={`b-${bIdx}-i-${iIdx}`}>{renderInlineMarkdown(item, `b-${bIdx}-${iIdx}`)}</li>
              ))}
            </ol>
          );
        }
        return (
          <p key={`b-${bIdx}`} className="whitespace-pre-wrap break-words">
            {renderInlineMarkdown(block.text, `b-${bIdx}`)}
          </p>
        );
      })}
    </div>
  );
}

function formatPromptLabel(promptText, t) {
  const lower = promptText.toLowerCase();
  if (lower.includes("department")) return t("navDepartments");
  if (lower.includes("program") || lower.includes("fee") || lower.includes("level")) {
    return t("aiQuickProgramsFees", { defaultValue: "Programs & Fees" });
  }
  if (lower.includes("teacher") || lower.includes("instructor")) return t("teachers");
  if (lower.includes("library") || lower.includes("book") || lower.includes("store")) {
    return t("aiQuickLibraryStore", { defaultValue: "Library Store" });
  }
  if (lower.includes("dawarat") || lower.includes("workshop")) {
    return t("aiQuickWorkshops", { defaultValue: "Workshops" });
  }
  if (lower.includes("contact") || lower.includes("school")) {
    return t("aiQuickSchoolInfo", { defaultValue: "School Info" });
  }
  return promptText.length > 28 ? `${promptText.slice(0, 26).trim()}…` : promptText;
}

function buildQuickPromptChips(quickPrompts, t) {
  if (!Array.isArray(quickPrompts) || quickPrompts.length === 0) {
    return [
      {
        label: t("aiQuickProgramsFees", { defaultValue: "Programs & Fees" }),
        prompt: t("aiPromptProgramsFees", {
          defaultValue: "What academic programs and fees are available?",
        }),
      },
      {
        label: t("navDepartments"),
        prompt: t("aiPromptDepartments", {
          defaultValue: "What departments does this school offer?",
        }),
      },
      {
        label: t("teachers"),
        prompt: t("aiPromptTeachers", {
          defaultValue: "Tell me about the teachers and instructors.",
        }),
      },
      {
        label: t("aiQuickLibraryStore", { defaultValue: "Library Store" }),
        prompt: t("aiPromptLibrary", {
          defaultValue: "What books or resources are in the library?",
        }),
      },
      {
        label: t("aiQuickWorkshops", { defaultValue: "Workshops" }),
        prompt: t("aiPromptWorkshops", {
          defaultValue: "What upcoming dawarat or workshops are available?",
        }),
      },
    ];
  }

  return quickPrompts
    .map((item) => {
      if (typeof item === "string" && item.trim()) {
        const prompt = item.trim();
        return { label: formatPromptLabel(prompt, t), prompt };
      }
      if (item && typeof item === "object" && typeof item.prompt === "string" && item.prompt.trim()) {
        const prompt = item.prompt.trim();
        return {
          label:
            typeof item.label === "string" && item.label.trim()
              ? item.label.trim()
              : formatPromptLabel(prompt, t),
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

function formatRoutingBadge(routing, t) {
  if (!routing || typeof routing !== "object") return null;
  const totalTokens = Number(routing.total_tokens ?? 0);
  if (totalTokens === 0) {
    return t("aiRoutingZeroToken", { defaultValue: "0-token pre-filter" });
  }
  const domains =
    Array.isArray(routing.domains) && routing.domains.length > 0
      ? routing.domains
      : [routing.decision || "general"];
  return t("aiRoutingGrounded", {
    defaultValue: "Grounded — {{domains}} — {{tokens}} tok",
    domains: domains.join(", "),
    tokens: totalTokens,
  });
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
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState("");
  const [inputError, setInputError] = useState("");
  const messagesEndRef = useRef(null);

  const chatMessageSchema = useMemo(
    () =>
      z.object({
        message: z
          .string({
            required_error: t("aiChatMessageRequired", {
              defaultValue: "Please enter a message.",
            }),
          })
          .trim()
          .min(1, t("aiChatMessageRequired", { defaultValue: "Please enter a message." }))
          .max(
            1500,
            t("aiChatMessageMax", {
              defaultValue: "Message cannot exceed 1500 characters.",
            })
          ),
      }),
    [t]
  );

  const quickChips = useMemo(
    () => buildQuickPromptChips(config?.quick_prompts, t),
    [config?.quick_prompts, t]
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

  const agentName =
    config?.name ||
    t("aiDefaultAgentName", {
      defaultValue: "{{school}} Concierge",
      school: school.name,
    });
  const scopeLabel = department?.name
    ? `${school.name} — ${department.name}`
    : t("aiDefaultScopeLabel", {
        defaultValue: "{{school}} — Zero-token FAQ + Gemini",
        school: school.name,
      });
  const isLightAccent = accentTextColor === "#0f172a";
  const headerControlClass = isLightAccent
    ? "border-slate-950/20! bg-slate-950/10! text-slate-950! hover:bg-slate-950/20!"
    : "border-white/25! bg-white/15! text-white! hover:bg-white/25!";

  return (
    <section
      aria-label={agentName}
      className="pointer-events-auto flex max-h-[78vh] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest text-foreground sm:w-[26rem]"
    >
      {/* Header */}
      <header
        className="flex items-start justify-between gap-3 px-4 py-3"
        style={{ backgroundColor: accentColor, color: accentTextColor }}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h2 className="truncate text-sm font-semibold">{agentName}</h2>
          </div>
          {scopeLabel ? (
            <p className="mt-0.5 truncate text-xs opacity-80">{scopeLabel}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <ActionButton
            type="button"
            variant="ghost"
            size="xs"
            onClick={handleReset}
            disabled={isSending}
            title={t("aiChatNewTitle", { defaultValue: "Start a new chat" })}
            className={headerControlClass}
          >
            <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{t("aiChatNewShort", { defaultValue: "New" })}</span>
          </ActionButton>
          <IconButton
            tone="neutral"
            size="sm"
            onClick={onClose}
            aria-label={t("aiChatCloseAria", { defaultValue: "Close AI chat" })}
            className={headerControlClass}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </IconButton>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 space-y-2.5 overflow-y-auto bg-md-surface p-3.5 text-xs">
        {isConfigLoading && messages.length === 0 ? (
          <div className="flex items-center gap-2 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-3.5 py-2.5 text-xs text-muted">
            <InlineSpinner className="h-3.5 w-3.5 text-primary" />
            <span>
              {t("aiChatLoadingAssistant", { defaultValue: "Loading campus assistant..." })}
            </span>
          </div>
        ) : null}

        {!isConfigLoading && messages.length === 0 ? (
          <div className="rounded-[20px] border border-md-outline-variant bg-md-surface-low px-3.5 py-2.5 text-xs text-muted">
            {t("aiChatWelcomePrompt", {
              defaultValue: "Ask a question about {{target}} below, or pick a topic.",
              target: department?.name || school.name,
            })}
          </div>
        ) : null}

        {messages.map((msg) => {
          const isUser = msg.role === "user";
          const telemetryLabel = !isUser ? formatRoutingBadge(msg.routing, t) : null;
          const sources = !isUser && Array.isArray(msg.sources) ? msg.sources : [];

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-[20px] px-3.5 py-2.5 text-xs leading-relaxed ${
                  isUser
                    ? ""
                    : "border border-md-outline-variant bg-md-surface-lowest text-foreground"
                }`}
                style={
                  isUser
                    ? { backgroundColor: accentColor, color: accentTextColor }
                    : undefined
                }
              >
                {isUser ? (
                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                ) : (
                  renderMarkdownContent(msg.content)
                )}
              </div>

              {sources.length > 0 ? (
                <div className="mt-1.5 flex max-w-[90%] flex-wrap gap-1">
                  {sources.map((src, idx) => {
                    const label =
                      src?.title ||
                      src?.type ||
                      t("aiChatSourceFallback", { defaultValue: "Source {{index}}", index: idx + 1 });
                    const url = typeof src?.url === "string" ? src.url.trim() : "";

                    if (!url) {
                      return (
                        <span
                          key={`${msg.id}-src-${idx}`}
                          className="inline-flex items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-1 text-xs font-medium leading-none text-muted"
                        >
                          <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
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
                          className="inline-flex items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-lowest px-2.5 py-1 text-xs font-medium leading-none text-primary transition hover:border-primary/40 hover:bg-md-surface-high"
                        >
                          <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{label}</span>
                        </a>
                      );
                    }

                    return (
                      <Link
                        key={`${msg.id}-src-${idx}`}
                        to={url}
                        className="inline-flex items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-lowest px-2.5 py-1 text-xs font-medium leading-none text-primary transition hover:border-primary/40 hover:bg-md-surface-high"
                      >
                        <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{label}</span>
                      </Link>
                    );
                  })}
                </div>
              ) : null}

              {telemetryLabel ? (
                <span className="font-mono-num mt-1 text-xs text-muted">
                  {telemetryLabel}
                </span>
              ) : null}
            </div>
          );
        })}

        {isSending ? (
          <div className="flex items-start">
            <div
              role="status"
              aria-label={t("aiChatTypingAria", { defaultValue: "Assistant is typing" })}
              className="inline-flex items-center gap-2 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-3.5 py-2 text-xs text-muted"
            >
              <InlineSpinner className="h-3 w-3 text-primary" />
              <span>{t("aiChatThinking", { defaultValue: "Thinking..." })}</span>
            </div>
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="break-words rounded-[20px] border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-xs text-danger"
          >
            {error}
          </div>
        ) : null}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompt Chips */}
      {quickChips.length > 0 ? (
        <div className="border-t border-md-outline-variant bg-md-surface-low px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {quickChips.map((chip) => (
              <ActionButton
                key={chip.prompt}
                type="button"
                variant="secondary"
                size="xs"
                disabled={isSending}
                onClick={() => handleChipClick(chip.prompt)}
                className="h-auto min-h-7 py-1.5 text-xs font-medium whitespace-normal text-start hover:border-primary/40"
              >
                {chip.label}
              </ActionButton>
            ))}
          </div>
        </div>
      ) : null}

      {/* Message Input */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="border-t border-md-outline-variant bg-md-surface-lowest p-3"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            data-label="ai-chat-input"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              if (inputError) setInputError("");
            }}
            maxLength={1500}
            placeholder={t("aiChatInputPlaceholder", {
              defaultValue: "Ask about fees, schedules, or library...",
            })}
            aria-label={t("aiChatInputAria", { defaultValue: "Ask a question" })}
            aria-invalid={inputError ? "true" : undefined}
            className="h-9 w-full rounded-full border border-md-outline-variant bg-md-surface-low px-4 text-xs text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
          <ActionButton
            type="submit"
            size="icon-lg"
            dataLabel="ai-chat-send"
            loading={isSending}
            aria-label={t("sendMessage")}
            style={{
              backgroundColor: accentColor,
              borderColor: isLightAccent ? "rgba(15, 23, 42, 0.18)" : accentColor,
              color: accentTextColor,
            }}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </ActionButton>
        </div>
        <div className="flex items-center justify-between gap-2">
          <FieldError error={inputError} />
          {inputValue.length > 1200 ? (
            <span className="font-mono-num ms-auto mt-1 text-xs text-muted">
              {inputValue.length}/1500
            </span>
          ) : null}
        </div>
      </form>
    </section>
  );
}

export function SchoolAiChatWidget({
  school,
  department = null,
  hasBottomStartFloatingAction = false,
}) {
  const { t } = useTranslation();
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

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  if (!school?.slug || (config && config.enabled === false)) {
    return null;
  }

  const isBottomLeft = config?.widget_position === "bottom-left";
  const accentColor = config?.widget_color || school.primary_color || "#1d4ed8";
  const accentTextColor = getContrastTextColor(accentColor);
  const isLightAccent = accentTextColor === "#0f172a";
  const positionClass = isBottomLeft
    ? `${hasBottomStartFloatingAction ? "bottom-18" : "bottom-5"} start-5 items-start`
    : "bottom-5 end-5 items-end";

  return (
    <div
      className={`pointer-events-none fixed z-40 flex flex-col gap-3 ${positionClass}`}
    >
      {isOpen ? (
        <SafeBoundary
          variant="inline"
          title={t("aiChatUnavailable", { defaultValue: "AI assistant unavailable" })}
        >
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
      ) : null}

      <ActionButton
        type="button"
        variant="primary"
        size="lg"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={
          isOpen
            ? t("aiChatCloseAssistant", { defaultValue: "Close AI assistant" })
            : t("aiChatAskAgent", {
                defaultValue: "Ask {{name}}",
                name:
                  config?.name ||
                  t("aiConciergeFallback", { defaultValue: "AI Concierge" }),
              })
        }
        className="pointer-events-auto rounded-full! px-4! hover:opacity-95"
        style={{
          backgroundColor: accentColor,
          borderColor: isLightAccent ? "rgba(15, 23, 42, 0.18)" : accentColor,
          color: accentTextColor,
        }}
      >
        {isOpen ? (
          <X className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>
          {isOpen
            ? t("close")
            : t("aiChatAskAgent", {
                defaultValue: "Ask {{name}}",
                name:
                  config?.name ||
                  t("aiConciergeFallback", { defaultValue: "AI Concierge" }),
              })}
        </span>
      </ActionButton>
    </div>
  );
}

export default SchoolAiChatWidget;
