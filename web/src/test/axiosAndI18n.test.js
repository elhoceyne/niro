import { afterEach, beforeEach, describe, expect, it } from "vitest";
import enJson from "@/assets/json/en.json";
import frJson from "@/assets/json/fr.json";
import arJson from "@/assets/json/ar.json";
import { clearAuthStorage, extractApiErrors } from "@/config/axios.js";
import { applyDocumentLocale } from "@/config/i18n.js";

describe("axios helpers and i18n configuration", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    applyDocumentLocale("en");
  });

  it("extractApiErrors handles null, Laravel 422 field arrays, strings, userMessage, and generic errors", () => {
    expect(extractApiErrors(null)).toEqual({
      message: "An unexpected error occurred.",
      fieldErrors: {},
    });

    const laravel422 = {
      response: {
        data: {
          message: "The given data was invalid.",
          errors: {
            email: ["The email has already been taken.", "Secondary error"],
            password: "Password too short",
          },
        },
      },
    };

    expect(extractApiErrors(laravel422)).toEqual({
      message: "The given data was invalid.",
      fieldErrors: {
        email: "The email has already been taken.",
        password: "Password too short",
      },
    });

    expect(
      extractApiErrors({
        userMessage: "Custom interceptor message",
        response: { data: { message: "Server message" } },
      })
    ).toEqual({
      message: "Custom interceptor message",
      fieldErrors: {},
    });

    expect(
      extractApiErrors({
        response: { data: { errors: { code: ["Invalid code"] } } },
      })
    ).toEqual({
      message: "Invalid code",
      fieldErrors: { code: "Invalid code" },
    });

    expect(extractApiErrors({ message: "Network Error" })).toEqual({
      message: "Network Error",
      fieldErrors: {},
    });
  });

  it("clearAuthStorage removes all auth and tenant keys from localStorage and sessionStorage without touching unrelated keys", () => {
    const authKeys = [
      "token",
      "role",
      "user_id",
      "email",
      "profile_picture",
      "user",
      "active_school_id",
      "active_department_id",
    ];

    for (const key of authKeys) {
      window.localStorage.setItem(key, "value");
      window.sessionStorage.setItem(key, "value");
    }
    window.localStorage.setItem("theme", "dark");
    window.sessionStorage.setItem("draft", "keep");

    clearAuthStorage();

    for (const key of authKeys) {
      expect(window.localStorage.getItem(key)).toBeNull();
      expect(window.sessionStorage.getItem(key)).toBeNull();
    }
    expect(window.localStorage.getItem("theme")).toBe("dark");
    expect(window.sessionStorage.getItem("draft")).toBe("keep");
  });

  it("en.json, fr.json, and ar.json have exact key parity and non-empty values", () => {
    const enKeys = Object.keys(enJson).sort();
    const frKeys = Object.keys(frJson).sort();
    const arKeys = Object.keys(arJson).sort();

    expect(enKeys).toEqual(frKeys);
    expect(enKeys).toEqual(arKeys);
    expect(enKeys.length).toBeGreaterThan(0);

    for (const key of enKeys) {
      expect(typeof enJson[key]).toBe("string");
      expect(enJson[key].trim().length).toBeGreaterThan(0);
      expect(typeof frJson[key]).toBe("string");
      expect(frJson[key].trim().length).toBeGreaterThan(0);
      expect(typeof arJson[key]).toBe("string");
      expect(arJson[key].trim().length).toBeGreaterThan(0);
    }
  });

  it("applyDocumentLocale sets lang and dir attributes for ar (rtl), fr (ltr), and en (ltr)", () => {
    applyDocumentLocale("ar");
    expect(document.documentElement.getAttribute("lang")).toBe("ar");
    expect(document.documentElement.getAttribute("dir")).toBe("rtl");

    applyDocumentLocale("fr");
    expect(document.documentElement.getAttribute("lang")).toBe("fr");
    expect(document.documentElement.getAttribute("dir")).toBe("ltr");

    applyDocumentLocale("en");
    expect(document.documentElement.getAttribute("lang")).toBe("en");
    expect(document.documentElement.getAttribute("dir")).toBe("ltr");

    applyDocumentLocale("es");
    expect(document.documentElement.getAttribute("lang")).toBe("en");
    expect(document.documentElement.getAttribute("dir")).toBe("ltr");
  });
});
