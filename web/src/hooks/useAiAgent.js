import { useCallback, useEffect, useRef, useState } from "react";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import * as aiAgentService from "@/services/aiAgent.js";

const VISITOR_KEY_STORAGE = "niro_ai_visitor_key";

function createLocalId(prefix = "msg") {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function getOrCreateVisitorKey() {
  if (typeof window === "undefined") return null;
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY_STORAGE);
    if (existing && existing.trim()) {
      return existing;
    }
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `visitor_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VISITOR_KEY_STORAGE, generated);
    return generated;
  } catch {
    return null;
  }
}

function buildWelcomeMessages(config) {
  const welcome = config?.welcome_message;
  if (config?.enabled === false || typeof welcome !== "string" || !welcome.trim()) {
    return [];
  }
  return [
    {
      id: createLocalId("welcome"),
      role: "assistant",
      content: welcome.trim(),
      routing: null,
      sources: [],
      createdAt: new Date().toISOString(),
    },
  ];
}

// ---------------------------------------------------------------------------
// Authenticated School AI Config
// ---------------------------------------------------------------------------

export function useSchoolAiConfig(schoolId) {
  const [config, setConfig] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(schoolId));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!schoolId) {
      requestIdRef.current += 1;
      setConfig(null);
      setIsLoading(false);
      setError("");
      return null;
    }

    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");

    try {
      const data = await aiAgentService.fetchSchoolAiConfig(schoolId);
      if (reqId !== requestIdRef.current) return null;
      setConfig(data ?? null);
      return data ?? null;
    } catch (err) {
      if (reqId !== requestIdRef.current) return null;
      const { message } = extractApiErrors(err);
      setError(message);
      return null;
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [schoolId]);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [reload]);

  return { config, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Update School AI Config
// ---------------------------------------------------------------------------

export function useUpdateSchoolAiConfig(schoolId, onSuccess) {
  const inFlightRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const saveConfig = useCallback(
    async (payload) => {
      if (inFlightRef.current) {
        return {
          blocked: true,
          success: false,
          data: null,
          error: null,
          fieldErrors: {},
        };
      }

      if (!schoolId) {
        const message = "No active school selected.";
        setError(message);
        setFieldErrors({});
        return {
          success: false,
          data: null,
          error: message,
          fieldErrors: {},
        };
      }

      inFlightRef.current = true;
      setIsPending(true);
      setError(null);
      setFieldErrors({});

      try {
        const data = await aiAgentService.updateSchoolAiConfig(schoolId, payload);
        notifySuccess("AI agent settings saved.");
        await onSuccessRef.current?.(data);
        return {
          success: true,
          data,
          error: null,
          fieldErrors: {},
        };
      } catch (err) {
        const { message, fieldErrors: nextFieldErrors } = extractApiErrors(err);
        setError(message);
        setFieldErrors(nextFieldErrors || {});
        notifyError(message);
        return {
          success: false,
          data: null,
          error: message,
          fieldErrors: nextFieldErrors || {},
        };
      } finally {
        inFlightRef.current = false;
        setIsPending(false);
      }
    },
    [schoolId]
  );

  return { saveConfig, isPending, error, fieldErrors };
}

// ---------------------------------------------------------------------------
// School AI Analytics
// ---------------------------------------------------------------------------

export function useAiAgentAnalytics(schoolId) {
  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(schoolId));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!schoolId) {
      requestIdRef.current += 1;
      setAnalytics(null);
      setIsLoading(false);
      setError("");
      return null;
    }

    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");

    try {
      const data = await aiAgentService.fetchSchoolAiAnalytics(schoolId);
      if (reqId !== requestIdRef.current) return null;
      setAnalytics(data ?? null);
      return data ?? null;
    } catch (err) {
      if (reqId !== requestIdRef.current) return null;
      const { message } = extractApiErrors(err);
      setError(message);
      return null;
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [schoolId]);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [reload]);

  return { analytics, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// School Admin AI Playground Chat
// ---------------------------------------------------------------------------

export function useAiPlaygroundChat(schoolId) {
  const [messages, setMessages] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const inFlightRef = useRef(false);
  const sessionIdRef = useRef(null);

  const resetChat = useCallback(() => {
    sessionIdRef.current = null;
    setMessages([]);
    setError("");
  }, []);

  useEffect(() => {
    resetChat();
  }, [schoolId, resetChat]);

  const sendMessage = useCallback(
    async (input, options = {}) => {
      const rawMessage = typeof input === "string" ? input : input?.message;
      const trimmed = typeof rawMessage === "string" ? rawMessage.trim() : "";

      if (inFlightRef.current || !schoolId || !trimmed) {
        return { blocked: true, success: false, data: null };
      }

      const extra = typeof input === "object" && input !== null ? input : options;
      const payload = {
        message: trimmed,
        ...(sessionIdRef.current ? { session_id: sessionIdRef.current } : {}),
        ...(extra?.department_id ? { department_id: extra.department_id } : {}),
        ...(extra?.department_slug ? { department_slug: extra.department_slug } : {}),
      };

      const userMessage = {
        id: createLocalId("user"),
        role: "user",
        content: trimmed,
        createdAt: new Date().toISOString(),
      };

      inFlightRef.current = true;
      setIsSending(true);
      setError("");
      setMessages((prev) => [...prev, userMessage]);

      try {
        const res = await aiAgentService.sendPlaygroundAiMessage(schoolId, payload);
        if (res?.session_id) {
          sessionIdRef.current = res.session_id;
        }

        const assistantMessage = {
          id: createLocalId("assistant"),
          role: "assistant",
          content: res?.reply ?? "",
          routing: res?.routing ?? null,
          sources: Array.isArray(res?.sources) ? res.sources : [],
          trace: res?.trace ?? null,
          createdAt: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, assistantMessage]);
        return { success: true, data: res };
      } catch (err) {
        const { message } = extractApiErrors(err);
        setError(message);
        return { success: false, data: null, error: message };
      } finally {
        inFlightRef.current = false;
        setIsSending(false);
      }
    },
    [schoolId]
  );

  return { messages, sendMessage, resetChat, isSending, error };
}

// ---------------------------------------------------------------------------
// Public Visitor AI Chat
// ---------------------------------------------------------------------------

export function usePublicAiChat(schoolSlug, department = null) {
  const [config, setConfig] = useState(null);
  const [isConfigLoading, setIsConfigLoading] = useState(Boolean(schoolSlug));
  const [messages, setMessages] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");

  const configRequestIdRef = useRef(0);
  const inFlightRef = useRef(false);
  const sessionIdRef = useRef(null);
  const visitorKeyRef = useRef(null);

  if (visitorKeyRef.current === null && typeof window !== "undefined") {
    visitorKeyRef.current = getOrCreateVisitorKey();
  }

  const departmentId = department?.id ?? null;
  const departmentSlug = department?.slug ?? null;

  useEffect(() => {
    if (!schoolSlug) {
      configRequestIdRef.current += 1;
      setConfig(null);
      setIsConfigLoading(false);
      setMessages([]);
      setError("");
      sessionIdRef.current = null;
      return undefined;
    }

    const reqId = ++configRequestIdRef.current;
    setIsConfigLoading(true);
    setError("");
    sessionIdRef.current = null;

    aiAgentService
      .fetchPublicAiConfig(schoolSlug)
      .then((data) => {
        if (reqId !== configRequestIdRef.current) return;
        const nextConfig = data ?? null;
        setConfig(nextConfig);
        setMessages(buildWelcomeMessages(nextConfig));
      })
      .catch(() => {
        if (reqId !== configRequestIdRef.current) return;
        setConfig(null);
        setMessages([]);
      })
      .finally(() => {
        if (reqId === configRequestIdRef.current) {
          setIsConfigLoading(false);
        }
      });

    return () => {
      configRequestIdRef.current += 1;
    };
  }, [schoolSlug]);

  useEffect(() => {
    sessionIdRef.current = null;
  }, [departmentId, departmentSlug]);

  const resetChat = useCallback(() => {
    sessionIdRef.current = null;
    setError("");
    setMessages(buildWelcomeMessages(config));
  }, [config]);

  const sendMessage = useCallback(
    async (input) => {
      const rawMessage = typeof input === "string" ? input : input?.message;
      const trimmed = typeof rawMessage === "string" ? rawMessage.trim() : "";

      if (inFlightRef.current || !schoolSlug || !trimmed) {
        return { blocked: true, success: false, data: null };
      }

      const visitorKey = visitorKeyRef.current || getOrCreateVisitorKey();
      visitorKeyRef.current = visitorKey;

      const payload = {
        message: trimmed,
        ...(sessionIdRef.current ? { session_id: sessionIdRef.current } : {}),
        ...(departmentId ? { department_id: departmentId } : {}),
        ...(departmentSlug ? { department_slug: departmentSlug } : {}),
        ...(visitorKey ? { visitor_key: visitorKey } : {}),
      };

      const userMessage = {
        id: createLocalId("user"),
        role: "user",
        content: trimmed,
        createdAt: new Date().toISOString(),
      };

      inFlightRef.current = true;
      setIsSending(true);
      setError("");
      setMessages((prev) => [...prev, userMessage]);

      try {
        const res = await aiAgentService.sendPublicAiMessage(schoolSlug, payload);
        if (res?.session_id) {
          sessionIdRef.current = res.session_id;
        }

        const assistantMessage = {
          id: createLocalId("assistant"),
          role: "assistant",
          content: res?.reply ?? "",
          routing: res?.routing ?? null,
          sources: Array.isArray(res?.sources) ? res.sources : [],
          createdAt: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, assistantMessage]);
        return { success: true, data: res };
      } catch (err) {
        const { message } = extractApiErrors(err);
        setError(message);
        return { success: false, data: null, error: message };
      } finally {
        inFlightRef.current = false;
        setIsSending(false);
      }
    },
    [schoolSlug, departmentId, departmentSlug]
  );

  return {
    config,
    isConfigLoading,
    messages,
    sendMessage,
    resetChat,
    isSending,
    error,
  };
}

// ---------------------------------------------------------------------------
// 3-Tier AI Kill Switches (Global, Per-School, Per-User)
// ---------------------------------------------------------------------------

export function useAiKillSwitches(schoolId) {
  const [status, setStatus] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(schoolId));
  const [error, setError] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [actioningId, setActioningId] = useState(null);
  const requestIdRef = useRef(0);
  const actionLockRef = useRef(false);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");

    try {
      const data = await aiAgentService.fetchKillSwitchStatus(schoolId);
      if (reqId !== requestIdRef.current) return null;
      setStatus(data ?? null);
      return data ?? null;
    } catch (err) {
      if (reqId !== requestIdRef.current) return null;
      const { message } = extractApiErrors(err);
      setError(message);
      return null;
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [schoolId]);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [reload]);

  const toggleGlobal = useCallback(
    async ({ killed, reason = "", duration_minutes = null }) => {
      if (actionLockRef.current) return { success: false, blocked: true };

      if (killed) {
        const confirmed = await confirmAction({
          title: "Activate Global AI Kill Switch?",
          text: "This immediately stops Gemini API calls across ALL schools on the platform.",
          confirmText: "Yes, Kill Global AI",
          icon: "warning",
        });
        if (!confirmed) return { success: false, cancelled: true };
      }

      actionLockRef.current = true;
      setIsPending(true);
      setActioningId("global");

      try {
        const data = await aiAgentService.toggleGlobalKillSwitch({
          killed: Boolean(killed),
          reason: reason || null,
          ...(duration_minutes ? { duration_minutes: Number(duration_minutes) } : {}),
        });
        notifySuccess(data?.message || (killed ? "Global AI killed." : "Global AI resumed."));
        await reload();
        return { success: true, data };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      } finally {
        actionLockRef.current = false;
        setIsPending(false);
        setActioningId(null);
      }
    },
    [reload]
  );

  const toggleSchool = useCallback(
    async ({ killed, reason = "", duration_minutes = null }) => {
      if (!schoolId || actionLockRef.current) return { success: false, blocked: true };

      if (killed) {
        const confirmed = await confirmAction({
          title: "Pause School AI Assistant?",
          text: "Visitors will immediately stop triggering Gemini API requests for this school.",
          confirmText: "Kill School AI",
          icon: "warning",
        });
        if (!confirmed) return { success: false, cancelled: true };
      }

      actionLockRef.current = true;
      setIsPending(true);
      setActioningId("school");

      try {
        const data = await aiAgentService.toggleSchoolKillSwitch(schoolId, {
          killed: Boolean(killed),
          reason: reason || null,
          ...(duration_minutes ? { duration_minutes: Number(duration_minutes) } : {}),
        });
        notifySuccess(data?.message || (killed ? "School AI killed." : "School AI resumed."));
        await reload();
        return { success: true, data };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      } finally {
        actionLockRef.current = false;
        setIsPending(false);
        setActioningId(null);
      }
    },
    [reload, schoolId]
  );

  const toggleUser = useCallback(
    async ({ target_id, killed, global = false, reason = "", duration_minutes = null }) => {
      if (!schoolId || actionLockRef.current) return { success: false, blocked: true };

      actionLockRef.current = true;
      setIsPending(true);
      setActioningId(`user:${target_id}`);

      try {
        const data = await aiAgentService.toggleUserKillSwitch(schoolId, {
          target_id,
          killed: Boolean(killed),
          global: Boolean(global),
          reason: reason || null,
          ...(duration_minutes ? { duration_minutes: Number(duration_minutes) } : {}),
        });
        notifySuccess(data?.message || "User AI access updated.");
        await reload();
        return { success: true, data };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      } finally {
        actionLockRef.current = false;
        setIsPending(false);
        setActioningId(null);
      }
    },
    [reload, schoolId]
  );

  const removeUserSwitch = useCallback(
    async (switchId) => {
      if (!schoolId || !switchId || actionLockRef.current) {
        return { success: false, blocked: true };
      }

      actionLockRef.current = true;
      setIsPending(true);
      setActioningId(`remove:${switchId}`);

      try {
        await aiAgentService.removeUserKillSwitch(schoolId, switchId);
        notifySuccess("User AI block lifted.");
        await reload();
        return { success: true };
      } catch (err) {
        const { message } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message };
      } finally {
        actionLockRef.current = false;
        setIsPending(false);
        setActioningId(null);
      }
    },
    [reload, schoolId]
  );

  return {
    status,
    isLoading,
    error,
    reload,
    toggleGlobal,
    toggleSchool,
    toggleUser,
    removeUserSwitch,
    isPending,
    actioningId,
  };
}
