// Integration-test harness: a throwaway local database per test file, real HTTP via fetch.
// Env is set before the app is imported because config/env.ts reads it at import time.
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before } from "node:test";
import jwt from "jsonwebtoken";

const dbName = `flow_test_${randomBytes(4).toString("hex")}`;
// Set synchronously, before the first await: with top-level await, a test file's other imports
// (e.g. config/env) can be evaluated while this module is paused, and must already see these.
const mockPort = 20_000 + randomBytes(2).readUInt16BE(0) % 20_000;
process.env.ESEWA_STATUS_URL = `http://127.0.0.1:${mockPort}/status`;
process.env.ESEWA_FORM_URL = `http://127.0.0.1:${mockPort}/form`;
process.env.NODE_ENV = "test";
process.env.MONGODB_URI = `mongodb://127.0.0.1:27017/${dbName}`;
process.env.JWT_SECRET = randomBytes(48).toString("base64url");
process.env.JWT_EXPIRES_IN = "1h";
process.env.PORT = "0";

// Stand-in for eSewa's status API so payment tests never touch the network.
// Tests set the reply per transaction_uuid; unknown ids answer NOT_FOUND.
// Like eSewa, it echoes the transaction it was asked about; a reply can override those fields.
export const esewaStatus = new Map<string, { status: string; ref_id?: string | null; total_amount?: number; transaction_uuid?: string } | "down">();
const mock = createServer((req, res) => {
  const q = new URL(req.url ?? "", "http://x").searchParams;
  const uuid = q.get("transaction_uuid") ?? "";
  const reply = esewaStatus.get(uuid) ?? { status: "NOT_FOUND" };
  if (reply === "down") return res.writeHead(503).end();
  const echo = { transaction_uuid: uuid, product_code: q.get("product_code"), total_amount: Number(q.get("total_amount")) };
  res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ ...echo, ...reply }));
});
await new Promise<void>((resolve, reject) => mock.once("error", reject).listen(mockPort, "127.0.0.1", resolve));

const { default: mongoose } = await import("mongoose");
const { default: app } = await import("../app.js");
const { connectDatabase, disconnectDatabase } = await import("../config/database.js");
const { User } = await import("../moduels/auth/auth.model.js");

let base = "";
let server: ReturnType<typeof app.listen>;

before(async () => {
  await connectDatabase();
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

after(async () => {
  // Guard: only ever drop the throwaway database this file created.
  if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
  await disconnectDatabase();
  await new Promise((r) => server.close(r));
  mock.close();
});

export const api = async (method: string, path: string, opts: { token?: string; body?: unknown; headers?: Record<string, string> } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
      ...opts.headers,
    },
    body: opts.body === undefined ? null : JSON.stringify(opts.body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
};

let n = 0;
/**
 * Creates a user straight in the throwaway DB and signs a token the same way the API does.
 * Going around /auth/register keeps tests clear of the real auth rate limiter.
 */
export const newUser = async (role: "user" | "admin" = "user") => {
  const email = `u${++n}_${randomBytes(3).toString("hex")}@test.local`;
  const user = await User.create({ name: `User ${n}`, email, password: "Str0ngPass!x", role });
  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET!, { algorithm: "HS256", expiresIn: "1h" });
  return { token, id: String(user.id), email };
};
