import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  dateSchema,
  emailSchema,
  nonNegativeNumberSchema,
  optionalEmailSchema,
  passwordSchema,
  phoneSchema,
  positiveNumberSchema,
  requiredString,
  validateSchema,
} from "@/utils/validation.js";

describe("validation schemas and helpers", () => {
  it("requiredString validates non-empty trimmed strings and uses custom labels", () => {
    const schema = requiredString("Campus name");
    expect(schema.parse("  Niro Complex  ")).toBe("Niro Complex");

    const emptyRes = schema.safeParse("   ");
    expect(emptyRes.success).toBe(false);
    expect(emptyRes.error.issues[0].message).toBe("Campus name is required");

    const missingRes = requiredString().safeParse(undefined);
    expect(missingRes.success).toBe(false);
    expect(missingRes.error.issues[0].message.length).toBeGreaterThan(0);

    const emptyDefaultRes = requiredString().safeParse("");
    expect(emptyDefaultRes.success).toBe(false);
    expect(emptyDefaultRes.error.issues[0].message).toBe("This field is required");
  });

  it("emailSchema and optionalEmailSchema enforce email rules", () => {
    expect(emailSchema.parse("  user@niro.edu  ")).toBe("user@niro.edu");
    expect(emailSchema.safeParse("").error.issues[0].message).toBe("Email is required");
    expect(emailSchema.safeParse("invalid-email").error.issues[0].message).toBe(
      "Enter a valid email address"
    );

    expect(optionalEmailSchema.parse("")).toBe("");
    expect(optionalEmailSchema.parse("   ")).toBe("");
    expect(optionalEmailSchema.parse("  info@niro.edu ")).toBe("info@niro.edu");
    expect(optionalEmailSchema.safeParse("bad@").error.issues[0].message).toBe(
      "Enter a valid email address"
    );
  });

  it("phoneSchema validates length boundaries (8..20)", () => {
    expect(phoneSchema.parse(" 0550123456 ")).toBe("0550123456");
    expect(phoneSchema.parse("12345678")).toBe("12345678");
    expect(phoneSchema.parse("12345678901234567890")).toBe("12345678901234567890");

    expect(phoneSchema.safeParse("1234567").error.issues[0].message).toBe(
      "Enter a valid phone number"
    );
    expect(phoneSchema.safeParse("123456789012345678901").error.issues[0].message).toBe(
      "Phone number is too long"
    );
    expect(phoneSchema.safeParse("").error.issues[0].message).toBe("Enter a valid phone number");
    expect(phoneSchema.safeParse(undefined).success).toBe(false);
  });

  it("passwordSchema requires at least 6 characters", () => {
    expect(passwordSchema.parse("secret")).toBe("secret");
    expect(passwordSchema.safeParse("12345").error.issues[0].message).toBe(
      "Password must be at least 6 characters"
    );
    expect(passwordSchema.safeParse("").error.issues[0].message).toBe(
      "Password must be at least 6 characters"
    );
    expect(passwordSchema.safeParse(undefined).success).toBe(false);
  });

  it("positiveNumberSchema and nonNegativeNumberSchema coerce numbers and enforce bounds", () => {
    const pos = positiveNumberSchema("Tuition");
    expect(pos.parse("1500")).toBe(1500);
    expect(pos.parse(0.5)).toBe(0.5);
    expect(pos.safeParse(0).error.issues[0].message).toBe("Tuition must be greater than 0");
    expect(pos.safeParse(-10).error.issues[0].message).toBe("Tuition must be greater than 0");
    expect(pos.safeParse("abc").success).toBe(false);

    const nonNeg = nonNegativeNumberSchema("Discount");
    expect(nonNeg.parse("0")).toBe(0);
    expect(nonNeg.parse(250)).toBe(250);
    expect(nonNeg.safeParse(-1).error.issues[0].message).toBe("Discount cannot be negative");
    expect(nonNeg.safeParse("xyz").success).toBe(false);
  });

  it("dateSchema requires a non-empty string", () => {
    const schema = dateSchema("Birthdate");
    expect(schema.parse(" 2005-09-01 ")).toBe("2005-09-01");
    expect(schema.safeParse("").error.issues[0].message).toBe("Birthdate is required");
    expect(dateSchema().safeParse("").error.issues[0].message).toBe("Date is required");
    expect(dateSchema().safeParse(undefined).success).toBe(false);
  });

  it("validateSchema maps nested paths, preserves first error per field, and handles root errors", () => {
    const formSchema = z.object({
      email: emailSchema,
      profile: z.object({
        name: requiredString("Name"),
      }),
    });

    const ok = validateSchema(formSchema, {
      email: "  lina@niro.edu ",
      profile: { name: " Lina " },
    });
    expect(ok).toEqual({
      success: true,
      data: { email: "lina@niro.edu", profile: { name: "Lina" } },
      fieldErrors: {},
      message: "",
    });

    const bad = validateSchema(formSchema, {
      email: "not-an-email",
      profile: { name: "" },
    });
    expect(bad.success).toBe(false);
    expect(bad.data).toBeNull();
    expect(bad.fieldErrors).toEqual({
      email: "Enter a valid email address",
      "profile.name": "Name is required",
    });
    expect(bad.message).toBe("Enter a valid email address");

    const rootSchema = z.string().refine(() => false, "Global failure");
    const rootRes = validateSchema(rootSchema, "x");
    expect(rootRes.success).toBe(false);
    expect(rootRes.fieldErrors).toEqual({ _form: "Global failure" });
    expect(rootRes.message).toBe("Global failure");
  });
});
