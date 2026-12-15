import { z } from "zod";
import { translateApiMessage } from "@/utils/i18nDynamic.js";

export const requiredString = (label = "This field") =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`);

export const emailSchema = z
  .string({ error: "Email is required" })
  .trim()
  .min(1, "Email is required")
  .email("Enter a valid email address");

export const optionalEmailSchema = z
  .string({ error: "Enter a valid email address" })
  .trim()
  .refine((val) => val === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), "Enter a valid email address");

export const phoneSchema = z
  .string({ error: "Phone number is required" })
  .trim()
  .min(8, "Enter a valid phone number")
  .max(20, "Phone number is too long");

export const passwordSchema = z
  .string({ error: "Password is required" })
  .min(6, "Password must be at least 6 characters");

export const positiveNumberSchema = (label = "Amount") =>
  z.coerce
    .number({ error: `${label} must be a number` })
    .refine((n) => Number.isFinite(n) && n > 0, `${label} must be greater than 0`);

export const nonNegativeNumberSchema = (label = "Value") =>
  z.coerce
    .number({ error: `${label} must be a number` })
    .refine((n) => Number.isFinite(n) && n >= 0, `${label} cannot be negative`);

export const dateSchema = (label = "Date") =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`);

export function validateSchema(schema, data) {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data, fieldErrors: {}, message: "" };
  }

  const fieldErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = translateApiMessage(issue.message);
    }
  }

  const firstMessage =
    translateApiMessage(result.error.issues[0]?.message) ||
    translateApiMessage("Please check the highlighted fields.");
  return {
    success: false,
    data: null,
    fieldErrors,
    message: firstMessage,
  };
}
