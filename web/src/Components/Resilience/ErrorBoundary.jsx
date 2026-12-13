import React from "react";

export class ErrorBoundary extends React.Component {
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

    const variant = this.props.variant || "section";
    const title = this.props.title || "Something didn't load";
    const description =
      this.props.description ||
      this.state.error?.message ||
      "This section ran into an unexpected problem.";

    if (variant === "inline") {
      return (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          <span className="truncate">{title}</span>
          <button
            type="button"
            onClick={this.reset}
            className="shrink-0 rounded-md bg-danger px-2.5 py-1 text-xs font-medium text-white hover:bg-danger-hover"
          >
            Try again
          </button>
        </div>
      );
    }

    if (variant === "page") {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 py-12 text-foreground">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-danger/10 text-danger">
              <i className="fa-solid fa-triangle-exclamation text-2xl" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">{title}</h1>
            <p className="mt-2 text-sm text-muted">{description}</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.reset}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-hover"
              >
                <i className="fa-solid fa-rotate-right" />
                Try again
              </button>
              <button
                type="button"
                onClick={() => {
                  window.location.href = "/";
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface-elevated px-4 py-2.5 text-sm font-medium text-foreground hover:bg-accent"
              >
                Go home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        role="alert"
        className="flex flex-col items-center justify-center rounded-xl border border-danger/25 bg-surface p-6 text-center shadow-sm"
      >
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-danger/10 text-danger">
          <i className="fa-solid fa-circle-exclamation text-lg" />
        </div>
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        <p className="mt-1 max-w-md text-sm text-muted">{description}</p>
        <button
          type="button"
          onClick={this.reset}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover"
        >
          <i className="fa-solid fa-rotate-right" />
          Reload section
        </button>
      </div>
    );
  }
}

export default ErrorBoundary;
