import type { StringValue } from "ms";
import { esewaConfig } from "../moduels/payment/esewa.js";

function required(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required env var: ${key}`);
  return value;
}

const optional = (key: string, fallback: string) => process.env[key] || fallback;

const isLocalUri = (uri: string) => /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(uri);

// Tests wipe their database and fake eSewa, so they may only ever talk to local services.
if (process.env.NODE_ENV === "test") {
  if (!isLocalUri(required("MONGODB_URI"))) throw new Error("Refusing to run tests against a non-local MongoDB");
  for (const key of ["ESEWA_STATUS_URL", "ESEWA_FORM_URL"]) {
    if (!/^http:\/\/127\.0\.0\.1:\d+\//.test(process.env[key] ?? "")) throw new Error(`Refusing to run tests with a non-local ${key}`);
  }
}
// A production server must say which eSewa it talks to, so it never takes test money by default.
if (process.env.NODE_ENV === "production" && !process.env.ESEWA_ENVIRONMENT) {
  throw new Error('Set ESEWA_ENVIRONMENT to "sandbox" or "production"');
}
const esewa = esewaConfig(process.env);
// A short HS256 secret can be brute-forced from any issued token.
if (process.env.NODE_ENV === "production" && required("JWT_SECRET").length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters in production");
}

export const env = {
  PORT: Number(required("PORT")),
  JWT_SECRET: required("JWT_SECRET"),
  JWT_EXPIRES_IN: required("JWT_EXPIRES_IN") as StringValue,
  MONGODB_URI: required("MONGODB_URI"),
  CLIENT_URL: optional("CLIENT_URL", "http://localhost:3000"),
  // See esewaConfig: sandbox defaults are eSewa's public UAT values; production must be explicit.
  ESEWA_ENVIRONMENT: esewa.environment,
  ESEWA_PRODUCT_CODE: esewa.productCode,
  ESEWA_SECRET_KEY: esewa.secretKey,
  ESEWA_FORM_URL: esewa.formUrl,
  ESEWA_STATUS_URL: esewa.statusUrl,
  // Defaults only; an admin can change price and duration at runtime (Phase 5).
  PRO_PRICE: Number(optional("PRO_PRICE", "100")),
  PRO_DURATION_DAYS: Number(optional("PRO_DURATION_DAYS", "30")),
  FREE_MAX_SUBJECTS: Number(optional("FREE_MAX_SUBJECTS", "5")),
  // Whose calendar "today" is: decides when work becomes overdue and where weeks and months start.
  APP_TIME_ZONE: optional("APP_TIME_ZONE", "Asia/Kathmandu"),
};

try {
  new Intl.DateTimeFormat("en-CA", { timeZone: env.APP_TIME_ZONE });
} catch {
  throw new Error(`APP_TIME_ZONE is not a valid IANA time zone: ${env.APP_TIME_ZONE}`);
}
