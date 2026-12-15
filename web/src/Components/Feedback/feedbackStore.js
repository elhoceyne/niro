// Zero-dependency Toast, Rich Notification, and Queued Alert Dialog Store.

const DEFAULT_TOAST_DURATION = 3800;
const ERROR_TOAST_DURATION = 5200;
const MAX_VISIBLE_TOASTS = 5;
const DEDUPE_WINDOW_MS = 1400;

let idSeq = 0;
const nextId = (prefix) => {
  idSeq += 1;
  return `${prefix}-${Date.now()}-${idSeq}`;
};

const listeners = new Set();
const toastTimers = new Map();
const recentDedupe = new Map();
let alertTimerId = null;

let state = {
  toasts: [],
  activeAlert: null,
  alertQueue: [],
};

function emit() {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Ignore subscriber errors so feedback notifications remain resilient
    }
  }
}

export function subscribeFeedback(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getFeedbackSnapshot() {
  return state;
}

function clearToastTimer(id) {
  const handle = toastTimers.get(id);
  if (handle !== undefined) {
    clearTimeout(handle);
    toastTimers.delete(id);
  }
}

function scheduleToastDismiss(id, ms) {
  clearToastTimer(id);
  if (!ms || !Number.isFinite(ms) || ms <= 0) return;
  const handle = setTimeout(() => {
    dismissToast(id);
  }, ms);
  toastTimers.set(id, handle);
}

function normalizeToastArgs(type, messageOrOpts, maybeOpts = {}) {
  if (messageOrOpts && typeof messageOrOpts === "object" && !Array.isArray(messageOrOpts)) {
    return { ...messageOrOpts, type: messageOrOpts.type || type };
  }
  return {
    ...maybeOpts,
    type: maybeOpts?.type || type,
    message: messageOrOpts != null ? String(messageOrOpts) : "",
  };
}

export function dismissToast(id) {
  clearToastTimer(id);
  const exists = state.toasts.some((t) => t.id === id);
  if (!exists) return;
  state = {
    ...state,
    toasts: state.toasts.filter((t) => t.id !== id),
  };
  emit();
}

export function dismissAllToasts() {
  for (const id of toastTimers.keys()) {
    clearTimeout(toastTimers.get(id));
  }
  toastTimers.clear();
  if (state.toasts.length === 0) return;
  state = { ...state, toasts: [] };
  emit();
}

export function pauseToast(id) {
  const target = state.toasts.find((t) => t.id === id);
  if (!target || target.paused || !target.duration || target.duration <= 0) return;
  clearToastTimer(id);
  const elapsed = Date.now() - target.resumedAt;
  const remaining = Math.max(250, target.remaining - elapsed);
  state = {
    ...state,
    toasts: state.toasts.map((t) =>
      t.id === id ? { ...t, paused: true, remaining } : t
    ),
  };
  emit();
}

export function resumeToast(id) {
  const target = state.toasts.find((t) => t.id === id);
  if (!target || !target.paused || !target.duration || target.duration <= 0) return;
  const now = Date.now();
  state = {
    ...state,
    toasts: state.toasts.map((t) =>
      t.id === id ? { ...t, paused: false, resumedAt: now } : t
    ),
  };
  scheduleToastDismiss(id, target.remaining);
  emit();
}

export function updateToast(id, patch = {}) {
  const target = state.toasts.find((t) => t.id === id);
  if (!target) return null;

  const nextDuration =
    patch.duration !== undefined
      ? patch.duration
      : patch.type && patch.type !== "loading" && target.type === "loading" && !target.duration
        ? DEFAULT_TOAST_DURATION
        : target.duration;

  const now = Date.now();
  const updated = {
    ...target,
    ...patch,
    duration: nextDuration,
    remaining: nextDuration,
    resumedAt: now,
    paused: false,
  };

  state = {
    ...state,
    toasts: state.toasts.map((t) => (t.id === id ? updated : t)),
  };

  if (nextDuration && Number.isFinite(nextDuration) && nextDuration > 0) {
    scheduleToastDismiss(id, nextDuration);
  } else {
    clearToastTimer(id);
  }

  emit();
  return id;
}

export function showToast(rawOptions = {}) {
  const type = rawOptions.type || "info";
  const title = rawOptions.title ? String(rawOptions.title) : "";
  const description = rawOptions.description
    ? String(rawOptions.description)
    : rawOptions.message
      ? String(rawOptions.message)
      : "";

  if (!title && !description && type !== "loading") {
    return null;
  }

  const dedupeKey = `${type}:${title}:${description}`;
  const now = Date.now();
  if (!rawOptions.allowDuplicate && !rawOptions.id) {
    const lastSeen = recentDedupe.get(dedupeKey);
    if (lastSeen && now - lastSeen < DEDUPE_WINDOW_MS) {
      const existing = state.toasts.find(
        (t) => `${t.type}:${t.title}:${t.description}` === dedupeKey
      );
      if (existing) {
        if (existing.duration > 0) {
          updateToast(existing.id, { duration: existing.duration });
        }
        return existing.id;
      }
    }
    recentDedupe.set(dedupeKey, now);
    if (recentDedupe.size > 40) {
      const oldestKey = recentDedupe.keys().next().value;
      recentDedupe.delete(oldestKey);
    }
  }

  const defaultDur =
    type === "loading"
      ? 0
      : type === "error"
        ? ERROR_TOAST_DURATION
        : DEFAULT_TOAST_DURATION;
  const duration =
    rawOptions.duration !== undefined
      ? Number(rawOptions.duration)
      : rawOptions.autoClose !== undefined
        ? rawOptions.autoClose === false
          ? 0
          : Number(rawOptions.autoClose)
        : defaultDur;

  const id = rawOptions.id || nextId("toast");
  const entry = {
    id,
    type,
    kind: rawOptions.kind || "toast",
    title,
    description,
    action: rawOptions.action || null, // { label, onClick }
    duration: Number.isFinite(duration) ? Math.max(0, duration) : defaultDur,
    remaining: Number.isFinite(duration) ? Math.max(0, duration) : defaultDur,
    resumedAt: now,
    paused: false,
    createdAt: now,
  };

  let nextToasts = [entry, ...state.toasts.filter((t) => t.id !== id)];
  if (nextToasts.length > MAX_VISIBLE_TOASTS) {
    const trimmed = nextToasts.slice(MAX_VISIBLE_TOASTS);
    for (const old of trimmed) {
      clearToastTimer(old.id);
    }
    nextToasts = nextToasts.slice(0, MAX_VISIBLE_TOASTS);
  }

  state = { ...state, toasts: nextToasts };
  if (entry.duration > 0) {
    scheduleToastDismiss(id, entry.duration);
  }
  emit();
  return id;
}

export const niroToast = {
  show: (opts) => showToast(opts),
  success: (msg, opts) => showToast(normalizeToastArgs("success", msg, opts)),
  error: (msg, opts) => showToast(normalizeToastArgs("error", msg, opts)),
  warning: (msg, opts) => showToast(normalizeToastArgs("warning", msg, opts)),
  info: (msg, opts) => showToast(normalizeToastArgs("info", msg, opts)),
  loading: (msg, opts) =>
    showToast(normalizeToastArgs("loading", msg, { duration: 0, ...opts })),
  notify: (opts = {}) =>
    showToast({
      kind: "notification",
      type: opts.tone || opts.type || "info",
      duration: opts.duration ?? 5500,
      ...opts,
    }),
  promise: async (promiseOrFn, messages = {}) => {
    const id = niroToast.loading(messages.loading || "Working...", {
      allowDuplicate: true,
    });
    try {
      const target = typeof promiseOrFn === "function" ? promiseOrFn() : promiseOrFn;
      const result = await target;
      const successCfg =
        typeof messages.success === "function" ? messages.success(result) : messages.success;
      const patch =
        successCfg && typeof successCfg === "object"
          ? { type: "success", ...successCfg }
          : { type: "success", description: successCfg ? String(successCfg) : "Completed." };
      updateToast(id, { ...patch, duration: DEFAULT_TOAST_DURATION });
      return result;
    } catch (err) {
      const errorCfg =
        typeof messages.error === "function" ? messages.error(err) : messages.error;
      const patch =
        errorCfg && typeof errorCfg === "object"
          ? { type: "error", ...errorCfg }
          : {
              type: "error",
              description: errorCfg
                ? String(errorCfg)
                : err?.message || "Something went wrong.",
            };
      updateToast(id, { ...patch, duration: ERROR_TOAST_DURATION });
      throw err;
    }
  },
  update: updateToast,
  dismiss: dismissToast,
  dismissAll: dismissAllToasts,
  pause: pauseToast,
  resume: resumeToast,
};

// ---------------------------------------------------------------------------
// Queued Modal Alert / Confirm / Prompt Engine (Zero-dependency custom dialog modal)
// ---------------------------------------------------------------------------

function clearAlertTimer() {
  if (alertTimerId !== null) {
    clearTimeout(alertTimerId);
    alertTimerId = null;
  }
}

function resolveColorToTone(color, explicitTone, icon) {
  if (explicitTone) return explicitTone;
  const raw = String(color || "").toLowerCase();
  if (/dc2626|ef4444|d33|e11d48|b91c1c/.test(raw)) return "danger";
  if (/d97706|f59e0b|ca8a04/.test(raw)) return "warning";
  if (/059669|10b981|16a34a/.test(raw)) return "success";
  if (icon === "error") return "danger";
  return "primary";
}

function activateNextAlert() {
  clearAlertTimer();
  if (state.activeAlert || state.alertQueue.length === 0) return;
  const [next, ...rest] = state.alertQueue;
  state = {
    ...state,
    activeAlert: next,
    alertQueue: rest,
  };
  if (next.timer && Number.isFinite(next.timer) && next.timer > 0) {
    alertTimerId = setTimeout(() => {
      resolveActiveAlert({
        isConfirmed: false,
        isDenied: false,
        isDismissed: true,
        dismiss: "timer",
      });
    }, next.timer);
  }
  emit();
}

export function resolveActiveAlert(outcome) {
  const current = state.activeAlert;
  if (!current) return;
  clearAlertTimer();
  state = {
    ...state,
    activeAlert: null,
  };
  emit();
  current.resolve(outcome);
  activateNextAlert();
}

export function fireAlert(rawOptions = {}) {
  const opts =
    typeof rawOptions === "string" ? { title: rawOptions } : { ...rawOptions };

  return new Promise((resolve) => {
    const icon = opts.icon || (opts.input ? "question" : "info");
    const entry = {
      id: nextId("alert"),
      title: opts.title != null ? String(opts.title) : "",
      text: opts.text != null ? String(opts.text) : "",
      subtitle: opts.subtitle != null ? String(opts.subtitle) : "",
      badge: opts.badge != null ? String(opts.badge) : "",
      icon,
      showConfirmButton: opts.showConfirmButton !== false,
      confirmButtonText: opts.confirmButtonText || "OK",
      confirmTone: resolveColorToTone(
        opts.confirmButtonColor,
        opts.confirmTone,
        icon
      ),
      showDenyButton: Boolean(opts.showDenyButton),
      denyButtonText: opts.denyButtonText || "No",
      denyTone: resolveColorToTone(opts.denyButtonColor, opts.denyTone, "neutral"),
      showCancelButton: Boolean(opts.showCancelButton),
      cancelButtonText: opts.cancelButtonText || "Cancel",
      showCloseButton: Boolean(opts.showCloseButton),
      reverseButtons: Boolean(opts.reverseButtons),
      allowOutsideClick: opts.allowOutsideClick !== false,
      allowEscapeKey: opts.allowEscapeKey !== false,
      timer: opts.timer ? Number(opts.timer) : null,
      timerProgressBar: Boolean(opts.timerProgressBar),
      input: opts.input || null,
      inputLabel: opts.inputLabel || "",
      inputPlaceholder: opts.inputPlaceholder || "",
      inputValue: opts.inputValue !== undefined ? String(opts.inputValue) : "",
      inputOptions: opts.inputOptions || null,
      inputValidator: typeof opts.inputValidator === "function" ? opts.inputValidator : null,
      preConfirm: typeof opts.preConfirm === "function" ? opts.preConfirm : null,
      resolve,
    };

    state = {
      ...state,
      alertQueue: [...state.alertQueue, entry],
    };
    if (!state.activeAlert) {
      activateNextAlert();
    } else {
      emit();
    }
  });
}

export const niroAlert = {
  fire: fireAlert,
  confirm: async (opts = {}) => {
    const res = await fireAlert({
      icon: "warning",
      showCancelButton: true,
      reverseButtons: true,
      confirmTone: "danger",
      ...opts,
    });
    return Boolean(res.isConfirmed);
  },
  alert: (opts = {}) => fireAlert({ icon: "info", ...opts }),
  prompt: async (opts = {}) => {
    const res = await fireAlert({
      icon: "question",
      input: opts.input || "text",
      showCancelButton: true,
      reverseButtons: true,
      ...opts,
    });
    return res.isConfirmed ? res.value : null;
  },
  close: (outcome = { isConfirmed: false, isDenied: false, isDismissed: true, dismiss: "close" }) =>
    resolveActiveAlert(outcome),
};

export function resetFeedbackStore() {
  clearAlertTimer();
  for (const id of toastTimers.keys()) {
    clearTimeout(toastTimers.get(id));
  }
  toastTimers.clear();
  recentDedupe.clear();
  if (state.activeAlert) {
    state.activeAlert.resolve({
      isConfirmed: false,
      isDenied: false,
      isDismissed: true,
      dismiss: "reset",
    });
  }
  for (const pending of state.alertQueue) {
    pending.resolve({
      isConfirmed: false,
      isDenied: false,
      isDismissed: true,
      dismiss: "reset",
    });
  }
  state = {
    toasts: [],
    activeAlert: null,
    alertQueue: [],
  };
  emit();
}
