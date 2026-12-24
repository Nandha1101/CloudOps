import { config } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

export const environmentFilePath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../.env"
);
config({ path: environmentFilePath });

const envSchema = z.object({
  NODE_ENV: z.string().optional(),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_ORIGIN: z.string().url().default("http://localhost:5173"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z.string().default("1h"),
  ADMIN_NAME: z.string().trim().min(1).optional(),
  ADMIN_EMAIL: z.email().trim().toLowerCase().optional(),
  ADMIN_PASSWORD: z.string().min(12).optional(),
  MONGODB_URI: z
    .string()
    .min(1, "MONGODB_URI is required")
    .refine(
      (uri) => uri.startsWith("mongodb://") || uri.startsWith("mongodb+srv://"),
      "MONGODB_URI must use mongodb:// or mongodb+srv://"
    )
});

export function parseEnvironment(environment) {
  const parsed = envSchema.parse(environment);
  if (
    parsed.NODE_ENV === "production" &&
    parsed.JWT_SECRET ===
      "replace-this-with-a-random-secret-of-32-characters-or-more"
  ) {
    throw new Error("JWT_SECRET must be replaced in production");
  }
  return parsed;
}

let env;
try {
  env = parseEnvironment(process.env);
} catch (error) {
  console.error("Invalid server environment configuration:");
  console.error(
    error instanceof z.ZodError ? error.flatten().fieldErrors : error.message
  );
  process.exit(1);
}

export default env;
