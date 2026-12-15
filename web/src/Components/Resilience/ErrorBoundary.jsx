import React from "react";
import { withTranslation } from "react-i18next";
import { AlertCircle, AlertTriangle, Home, RotateCw } from "lucide-react";
import i18n from "@/config/i18n.js";
import { ActionButton } from "./ActionButton";

class ErrorBoundaryBase extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    if (this.props.onError) {
      this.props.onError(error, info);
    }
  }

  componentDidUpdate(prevProps) {
    if (!this.state.hasError) return;
    const prevKeys = prevProps.resetKeys || [];
    const nextKeys = this.props.resetKeys || [];
    const changed =
      prevKeys.length !== nextKeys.length ||
      prevKeys.some((val, index) => val !== nextKeys[index]);
    if (changed) {
      this.reset();
    }
  }

  reset = () => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (typeof this.props.fallback === "function") {
      return this.props.fallback({ error: this.state.error, reset: this.reset });
    }
    if (this.props.fallback) {
      return this.props.fallback;
    }

    const t = this.props.t || ((key, opts) => i18n.t(key, opts));
    const variant = this.props.variant || "section";
    const title =
      this.props.title ||
      t("errorBoundaryTitle", { defaultValue: "Something didn't load" });
    const description =
      this.props.description ||
      this.state.error?.message ||
      t("errorBoundaryDesc", {
        defaultValue: "This section ran into an unexpected problem.",
      });

    if (variant === "inline") {
      return (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-[20px] border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger"
        >
          <span className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{title}</span>
          </span>
          <ActionButton
            type="button"
            variant="danger"
            size="xs"
            onClick={this.reset}
          >
            {t("tryAgain")}
          </ActionButton>
        </div>
      );
    }

    if (variant === "page") {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-md-surface px-6 py-12 text-foreground">
          <div className="w-full max-w-lg rounded-[28px] border border-md-outline-variant bg-md-surface-lowest p-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-danger/25 bg-danger/10 text-danger leading-none">
              <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <ActionButton
                type="button"
                variant="primary"
                size="lg"
                onClick={this.reset}
              >
                <RotateCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("tryAgain")}</span>
              </ActionButton>
              <ActionButton
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => {
                  window.location.href = "/";
                }}
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("goHome")}</span>
              </ActionButton>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        role="alert"
        className="flex flex-col items-center justify-center rounded-[24px] border border-danger/25 bg-md-surface-lowest p-6 text-center"
      >
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl border border-danger/25 bg-danger/10 text-danger leading-none">
          <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
        </div>
        <h3 className="font-display text-base font-semibold text-foreground">{title}</h3>
        <p className="mt-1 max-w-md text-sm leading-relaxed text-muted">{description}</p>
        <ActionButton
          type="button"
          variant="primary"
          size="md"
          onClick={this.reset}
          className="mt-4"
        >
          <RotateCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t("errorReloadSection", { defaultValue: "Reload section" })}</span>
        </ActionButton>
      </div>
    );
  }
}

export const ErrorBoundary = withTranslation()(ErrorBoundaryBase);

export default ErrorBoundary;
