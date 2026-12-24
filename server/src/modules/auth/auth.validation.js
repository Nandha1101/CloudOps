import { z } from "zod";

const passwordInput = z
  .string()
  .min(1, "Password is required")
  .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
    message: "Password must be no more than 72 bytes"
  });

export const loginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: passwordInput
});
