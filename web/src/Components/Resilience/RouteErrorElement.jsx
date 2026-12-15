import React from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Home, RotateCw } from "lucide-react";
import { isRouteErrorResponse, useNavigate, useRouteError } from "react-router-dom";
import { ActionButton } from "./ActionButton";

export function RouteErrorElement() {
  const { t } = useTranslation();
  const error = useRouteError();
  const navigate = useNavigate();

  let status = 500;
  let title = t("error500Title");
  let description = t("routeErrorDefaultDesc", {
    defaultValue:
      "An unexpected application error occurred. You can try reloading this page or returning home.",
  });

  if (isRouteErrorResponse(error)) {
    status = error.status;
    if (error.status === 404) {
      title = t("error404Title");
      description = t("routeError404Desc", {
        defaultValue: "The page you requested could not be found or may have moved.",
      });
    } else if (error.status === 403) {
      title = t("error403Title");
      description = t("routeError403Desc", {
        defaultValue: "You don't have permission to view this page.",
      });
    } else {
      title = error.statusText || t("routeErrorRequestTitle", { defaultValue: "Request error" });
      description = typeof error.data === "string" ? error.data : description;
    }
  } else if (error instanceof Error) {
    const isChunkError =
      /Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
        error.message
      );
    if (isChunkError) {
      title = t("routeErrorChunkTitle", { defaultValue: "New version available" });
      description = t("routeErrorChunkDesc", {
        defaultValue:
          "A newer build was deployed or a module failed to download. Reload to fetch the latest assets.",
      });
    } else if (error.message) {
      description = error.message;
    }
  }

  const isSevere = status >= 500 || status === 403;
  const badgeTone = isSevere
    ? "border-danger/25 bg-danger/10 text-danger"
    : "border-primary/25 bg-md-primary-container text-md-on-primary-container";

  return (
    <div className="flex min-h-[75vh] w-full items-center justify-center bg-md-surface px-6 py-12 text-foreground">
      <div className="w-full max-w-lg rounded-[28px] border border-md-outline-variant bg-md-surface-lowest p-8 text-center">
        <div
          className={`font-mono-num mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl border text-xl font-bold leading-none ${badgeTone}`}
        >
          {status}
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
            onClick={() => window.location.reload()}
          >
            <RotateCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t("routeErrorReloadPage", { defaultValue: "Reload page" })}</span>
          </ActionButton>
          <ActionButton
            type="button"
            variant="secondary"
            size="lg"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
            <span>{t("goBack")}</span>
          </ActionButton>
          <ActionButton
            type="button"
            variant="outline"
            size="lg"
            onClick={() => navigate("/")}
          >
            <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t("home")}</span>
          </ActionButton>
        </div>
      </div>
    </div>
  );
}

export default RouteErrorElement;
