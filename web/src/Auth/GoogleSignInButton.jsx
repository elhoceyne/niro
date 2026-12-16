import React from "react";
import { useTranslation } from "react-i18next";
import { ActionButton } from "@/Components/Resilience";

export function GoogleSignInButton({
  onClick,
  loading = false,
  disabled = false,
  label,
  dataLabel = "auth-google-signin",
}) {
  const { t } = useTranslation();
  const displayLabel = label || t("authContinueWithGoogle");

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-md-outline-variant" />
        <span className="text-xs font-medium text-muted whitespace-nowrap">
          {t("authOrContinueWith")}
        </span>
        <div className="h-px flex-1 bg-md-outline-variant" />
      </div>

      <ActionButton
        type="button"
        variant="secondary"
        size="lg"
        dataLabel={dataLabel}
        loading={loading}
        disabled={disabled}
        loadingText={t("authConnectingGoogle")}
        onClick={onClick}
        className="w-full font-semibold"
      >
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.23 1.18-3.25 0-6-2.2-6.98-5.15H1.01v3.14C3.05 21.2 7.2 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.02 14.02A7.18 7.18 0 0 1 4.64 12c0-.7.13-1.38.38-2.02V6.84H1.01A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.01 5.16l4.01-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.2 0 3.05 2.8 1.01 6.84l4.01 3.14C6 6.95 8.75 4.75 12 4.75Z"
          />
        </svg>
        <span>{displayLabel}</span>
      </ActionButton>
    </div>
  );
}

export default GoogleSignInButton;
