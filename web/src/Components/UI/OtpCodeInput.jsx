import { useRef } from "react";
import { useTranslation } from "react-i18next";

export function OtpCodeInput({
  id = "otp-code",
  value = "",
  onChange,
  length = 6,
  hasError = false,
}) {
  const { t } = useTranslation();
  const inputRefs = useRef([]);
  const normalized = String(value || "").slice(0, length);

  const emit = (chars) => {
    const next = chars.join("").slice(0, length);
    onChange?.(next);
  };

  const getChars = () =>
    Array.from({ length }, (_, idx) => normalized[idx] || "");

  const handleChange = (index, raw) => {
    const cleaned = raw.replace(/\s+/g, "");
    if (!cleaned) {
      const next = getChars();
      next[index] = "";
      emit(next);
      return;
    }

    if (cleaned.length > 1) {
      const prevChar = normalized[index] || "";
      if (cleaned.length === 2 && prevChar) {
        let typedChar = cleaned.slice(-1);
        if (cleaned[0] === prevChar) {
          typedChar = cleaned[1];
        } else if (cleaned[1] === prevChar) {
          typedChar = cleaned[0];
        }
        const next = getChars();
        next[index] = typedChar;
        emit(next);
        if (index < length - 1) {
          inputRefs.current[index + 1]?.focus();
        }
        return;
      }

      const next = getChars();
      for (let offset = 0; offset < cleaned.length && index + offset < length; offset += 1) {
        next[index + offset] = cleaned[offset];
      }
      emit(next);
      const focusIdx = Math.min(index + cleaned.length, length - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = getChars();
    next[index] = cleaned;
    emit(next);
    if (index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, event) => {
    if (event.key === "Backspace" && !normalized[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < length - 1) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (event) => {
    const pasted = event.clipboardData?.getData("text")?.replace(/\s+/g, "") || "";
    if (!pasted) return;
    event.preventDefault();
    const next = Array.from({ length }, (_, idx) => pasted[idx] || "");
    emit(next);
    const focusIdx = Math.min(pasted.length, length - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  return (
    <div dir="ltr" data-label={id} className="flex w-full justify-between gap-1.5 sm:gap-2">
      {Array.from({ length }, (_, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          id={idx === 0 ? id : `${id}-${idx}`}
          data-slot="otp-digit"
          data-label={`${id}-digit-${idx}`}
          type="text"
          inputMode="text"
          autoComplete={idx === 0 ? "one-time-code" : "off"}
          maxLength={length}
          aria-label={t("otpDigitAria", { defaultValue: "Verification digit {{index}}", index: idx + 1 })}
          value={normalized[idx] || ""}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          className={`h-11 w-10 rounded-xl border bg-md-surface-lowest text-center font-mono-num text-lg font-semibold leading-none text-foreground transition-colors focus:outline-none focus:ring-2 sm:w-11 ${
            hasError
              ? "border-danger focus:border-danger focus:ring-danger/20"
              : "border-md-outline-variant hover:border-md-outline focus:border-primary focus:ring-primary/20"
          }`}
        />
      ))}
    </div>
  );
}

export default OtpCodeInput;
