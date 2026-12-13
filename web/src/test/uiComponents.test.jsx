import React, { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import i18n from "@/config/i18n.js";
import {
  BrandKitModal,
  NIRO_SLOGAN,
  NiroBrandLogo,
  NiroIcon,
  NiroWordmark,
} from "@/Components/Brand/NiroBrand";
import { OtpCodeInput } from "@/Components/UI/OtpCodeInput";
import { ThemeSwitcher } from "@/Components/Dropdowns/ThemeSwitcher";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";

function renderWithI18n(ui) {
  return render(<I18nextProvider i18n={i18n}>{ui}</I18nextProvider>);
}

function ControlledOtp({ hasError = false, initial = "" }) {
  const [value, setValue] = useState(initial);
  return (
    <div>
      <OtpCodeInput value={value} onChange={setValue} hasError={hasError} />
      <span data-testid="otp-value">{value}</span>
    </div>
  );
}

describe("UI, Brand, Resilience, Theme, and OTP components", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.removeAttribute("data-theme");
  });

  afterEach(() => {
    cleanup();
  });

  it("NiroBrand renders pure-SVG icon, wordmark, lockup with dir='ltr', and BrandKitModal", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    const { container } = renderWithI18n(
      <div>
        <NiroIcon size={32} variant="primary" />
        <NiroIcon size={48} variant="tile" />
        <NiroWordmark height={28} variant="primary" />
        <NiroBrandLogo size="md" showIcon />
        <BrandKitModal open={true} onClose={onClose} />
      </div>
    );

    expect(screen.getAllByLabelText("Niro Mark").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByLabelText("Niro App Icon").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByLabelText("NIRO.").length).toBeGreaterThanOrEqual(2);

    // Zero <text> elements in brand SVGs (pure geometric vector paths)
    expect(container.querySelectorAll("svg text").length).toBe(0);

    // NiroBrandLogo enforces dir="ltr"
    const lockupSpan = container.querySelector('span[dir="ltr"]');
    expect(lockupSpan).not.toBeNull();

    // BrandKitModal renders dialog, bilingual slogans, and triggers close
    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText(NIRO_SLOGAN.en)).toBeInTheDocument();
    expect(screen.getByText(NIRO_SLOGAN.ar)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: i18n.t("close") }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("OtpCodeInput renders 6 inputs, advances focus, handles Backspace, Arrow keys, paste, and error styling", async () => {
    const { rerender } = render(<ControlledOtp />);
    const inputs = screen.getAllByRole("textbox");
    expect(inputs).toHaveLength(6);

    // Typing advances focus
    inputs[0].focus();
    fireEvent.change(inputs[0], { target: { value: "1" } });
    expect(screen.getByTestId("otp-value")).toHaveTextContent("1");
    expect(document.activeElement).toBe(inputs[1]);

    // ArrowRight & ArrowLeft navigation
    fireEvent.keyDown(inputs[1], { key: "ArrowRight" });
    expect(document.activeElement).toBe(inputs[2]);
    fireEvent.keyDown(inputs[2], { key: "ArrowLeft" });
    expect(document.activeElement).toBe(inputs[1]);

    // Backspace on empty cell moves focus back
    fireEvent.keyDown(inputs[1], { key: "Backspace" });
    expect(document.activeElement).toBe(inputs[0]);

    // Paste fills 6 digits and focuses last slot
    fireEvent.paste(inputs[0], {
      clipboardData: {
        getData: () => "654321",
      },
    });
    expect(screen.getByTestId("otp-value")).toHaveTextContent("654321");
    expect(document.activeElement).toBe(inputs[5]);

    // Error styling
    rerender(<ControlledOtp hasError={true} initial="12" />);
    const errorInputs = screen.getAllByRole("textbox");
    expect(errorInputs[0].className).toContain("border-danger");
  });

  it("ThemeSwitcher toggles light and dark mode on documentElement and localStorage", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem("theme", "light");

    renderWithI18n(<ThemeSwitcher showLabel />);
    const button = screen.getByRole("button");

    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    await user.click(button);
    expect(window.localStorage.getItem("theme")).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

    await user.click(button);
    expect(window.localStorage.getItem("theme")).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });

  it("ActionButton handles loading, aria-busy, disabled state, and click suppression", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    const { rerender } = render(
      <ActionButton onClick={onClick} loadingText="Saving...">
        Save
      </ActionButton>
    );

    const btn = screen.getByRole("button", { name: "Save" });
    expect(btn).not.toBeDisabled();
    expect(btn).not.toHaveAttribute("aria-busy");

    await user.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <ActionButton onClick={onClick} loading={true} loadingText="Saving...">
        Save
      </ActionButton>
    );

    const busyBtn = screen.getByRole("button", { name: /Saving\.\.\./i });
    expect(busyBtn).toBeDisabled();
    expect(busyBtn).toHaveAttribute("aria-busy", "true");
    await user.click(busyBtn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("FormErrorBanner and FieldError render alerts only when errors are present", () => {
    const { container, rerender } = render(
      <div>
        <FormErrorBanner message="" />
        <FieldError error="" />
      </div>
    );
    expect(container.querySelector('[role="alert"]')).toBeNull();

    rerender(
      <div>
        <FormErrorBanner message="Invalid credentials" />
        <FieldError error="Email is required" />
      </div>
    );

    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toHaveTextContent("Invalid credentials");
    expect(alerts[1]).toHaveTextContent("Email is required");
  });
});
