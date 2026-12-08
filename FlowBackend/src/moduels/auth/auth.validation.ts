import { z } from "zod";

// FR-1.4: minimum strength + common-password blocklist.
const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "12345678", "123456789", "1234567890", "qwerty123",
  "qwertyuiop", "iloveyou", "admin123", "welcome1", "letmein1", "abc12345", "football1", "monkey123",
  "Password1", "Password123", "Passw0rd", "P@ssw0rd", "Qwerty123", "Welcome123", "Admin123",
]);

export const registerSchema = z.object({
  name: z.string().trim().min(3, "Name must be at least 3 characters").max(30),
  email: z.email("Please enter a valid email").trim().toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72) // bcrypt ignores bytes past 72
    .regex(/[a-z]/, "Password needs a lowercase letter")
    .regex(/[A-Z]/, "Password needs an uppercase letter")
    .regex(/[0-9]/, "Password needs a number")
    .refine((p) => !COMMON_PASSWORDS.has(p), "This password is too common"),
});

export const loginSchema = z.object({
  email: z.email("Please enter a valid email").trim().toLowerCase(),
  password: z.string().min(1, "Password is required").max(72),
});

// Only fields a student may change about themselves; role, plan and status stay admin/payment-only.
export const profileSchema = z.object({
  heightCm: z.number().min(50, "Height must be at least 50 cm").max(272, "Height must be at most 272 cm").nullable(),
}).strict();
