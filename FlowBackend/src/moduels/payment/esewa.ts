import { createHmac, timingSafeEqual } from "node:crypto";

/** eSewa ePay v2 signature: base64(HMAC-SHA256("k1=v1,k2=v2,...")) over the fields named in signed_field_names. */
export const sign = (fields: Record<string, string>, signedFieldNames: string, secret: string) =>
  createHmac("sha256", secret)
    .update(signedFieldNames.split(",").map((k) => `${k}=${fields[k] ?? ""}`).join(","))
    .digest("base64");

// A callback must sign at least these, or a valid signature could cover only harmless fields.
const MUST_SIGN = ["status", "total_amount", "transaction_uuid", "product_code"];

export const signatureMatches = (fields: Record<string, string>, secret: string) => {
  if (!fields.signed_field_names || !fields.signature) return false;
  const signed = fields.signed_field_names.split(",");
  if (!MUST_SIGN.every((k) => signed.includes(k))) return false;
  const expected = Buffer.from(sign(fields, fields.signed_field_names, secret));
  const given = Buffer.from(fields.signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
};

/** eSewa redirects to success_url?data=<base64 JSON>. */
export const decodeCallback = (data: string): Record<string, string> | null => {
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64").toString("utf8"));
    return parsed && typeof parsed === "object" ? Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, String(v)])) : null;
  } catch {
    return null;
  }
};

/** eSewa formats amounts like "1,000.0". */
export const toAmount = (value: string | undefined) => Number(String(value ?? "").replace(/,/g, ""));

// eSewa's published UAT values (developer.esewa.com.np/pages/Epay): public test credentials, not secrets.
const UAT = {
  productCode: "EPAYTEST",
  secretKey: "8gBm/:&EnhH.1/q",
  formUrl: "https://rc-epay.esewa.com.np/api/epay/main/v2/form",
  statusUrl: "https://rc.esewa.com.np/api/epay/transaction/status/",
};
const LIVE = {
  formUrl: "https://epay.esewa.com.np/api/epay/main/v2/form",
  statusUrl: "https://esewa.com.np/api/epay/transaction/status/",
};

/**
 * eSewa settings for ESEWA_ENVIRONMENT. Sandbox falls back to the public UAT values; production
 * must be given real credentials and refuses anything that would quietly take test money.
 */
export const esewaConfig = (e: Record<string, string | undefined>) => {
  const environment = e.ESEWA_ENVIRONMENT || "sandbox";
  if (environment === "sandbox") {
    return {
      environment,
      productCode: e.ESEWA_PRODUCT_CODE || UAT.productCode,
      secretKey: e.ESEWA_SECRET_KEY || UAT.secretKey,
      formUrl: e.ESEWA_FORM_URL || UAT.formUrl,
      statusUrl: e.ESEWA_STATUS_URL || UAT.statusUrl,
    };
  }
  if (environment !== "production") throw new Error('ESEWA_ENVIRONMENT must be "sandbox" or "production"');
  const productCode = e.ESEWA_PRODUCT_CODE;
  const secretKey = e.ESEWA_SECRET_KEY;
  if (!productCode || !secretKey) throw new Error("ESEWA_PRODUCT_CODE and ESEWA_SECRET_KEY are required in production");
  if (productCode === UAT.productCode || secretKey === UAT.secretKey) throw new Error("eSewa test credentials cannot be used in production");
  const formUrl = e.ESEWA_FORM_URL || LIVE.formUrl;
  const statusUrl = e.ESEWA_STATUS_URL || LIVE.statusUrl;
  for (const url of [formUrl, statusUrl]) {
    const host = new URL(url).hostname;
    if (!url.startsWith("https://") || !host.endsWith("esewa.com.np") || host.startsWith("rc")) {
      throw new Error(`Production eSewa URL must be eSewa's live https address, got ${url}`);
    }
  }
  return { environment, productCode, secretKey, formUrl, statusUrl };
};
