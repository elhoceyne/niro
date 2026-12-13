import React from "react";
import { isRouteErrorResponse, useNavigate, useRouteError } from "react-router-dom";

export function RouteErrorElement() {
  const error = useRouteError();
  const navigate = useNavigate();

  let status = 500;
  let title = "Something went wrong";
  let description = "An unexpected application error occurred. You can try reloading this page or returning home.";

  if (isRouteErrorResponse(error)) {
    status = error.status;
    if (error.status === 404) {
      title = "Page not found";
      description = "The page you requested could not be found or may have moved.";
    } else if (error.status === 403) {
      title = "Access denied";
      description = "You don't have permission to view this page.";
    } else {
      title = error.statusText || "Request error";
      description = typeof error.data === "string" ? error.data : description;
    }
  } else if (error instanceof Error) {
    const isChunkError =
      /Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
        error.message
      );
    if (isChunkError) {
      title = "New version available";
      description = "A newer build was deployed or a module failed to download. Reload to fetch the latest assets.";
    } else if (error.message) {
      description = error.message;
    }
  }

  return (
    <div className="flex min-h-[75vh] w-full items-center justify-center bg-canvas px-6 py-12 text-foreground">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-xl font-bold text-primary">
          {status}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-hover"
          >
            <i className="fa-solid fa-rotate-right" />
            Reload page
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface-elevated px-4 py-2.5 text-sm font-medium text-foreground hover:bg-accent"
          >
            Go back
          </button>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-muted hover:text-foreground"
          >
            Home
          </button>
        </div>
      </div>
    </div>
  );
}

export default RouteErrorElement;
