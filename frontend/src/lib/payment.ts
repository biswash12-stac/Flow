import { api } from "./api";

export type Payment = { _id: string; idempotencyKey: string; amount: number; status: "PENDING" | "COMPLETE" | "FAILED" | "CANCELED"; refId: string; providerStatus?: string; durationDays?: number | null; createdAt: string };
type Initiate = { data: { payment: Payment; esewa: { url: string; fields: Record<string, string> } } };

// Every checkout gets a new key, which is also eSewa's transaction_uuid: eSewa rejects a uuid it has
// seen before ("Duplicate transaction UUID"), so a retry after coming back must never reuse one.
// The latest key is kept for the failure page, which asks the server what became of that attempt.
const KEY = "flow-payment-key";
export const clearPaymentKey = () => sessionStorage.removeItem(KEY);
export const currentPaymentKey = () => sessionStorage.getItem(KEY);

/** Start a payment, then post the signed form to eSewa (full-page navigation). The pay button is disabled while this runs. */
export async function payWithEsewa() {
  const key = crypto.randomUUID();
  sessionStorage.setItem(KEY, key);
  const res = await api<Initiate>("/payments/initiate", { method: "POST", headers: { "Idempotency-Key": key } });
  const form = document.createElement("form");
  form.method = "POST";
  form.action = res.data.esewa.url;
  for (const [name, value] of Object.entries(res.data.esewa.fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
}
