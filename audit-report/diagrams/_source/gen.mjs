// Generates the audit-report diagrams. Run: node gen.mjs <outDir>
import { writeFileSync, mkdirSync } from "node:fs";

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });

// Skin: user's 60-30-10 palette. accent text darkened from #16A085 (3.06:1) to #0E7C66 (4.78:1) on paper.
const C = { paper: "#F5F7FA", ink: "#243B53", muted: "#486581", soft: "#52606D", accent: "#0E7C66", tint: "rgba(22,160,133,0.10)", link: "#334E68", white: "#ffffff" };
const ink = (a) => `rgba(36,59,83,${a})`;
const F = { sans: "'Geist', system-ui, sans-serif", mono: "'Geist Mono', ui-monospace, monospace", serif: "'Instrument Serif', 'Noto Serif', serif" };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const KINDS = {
  exist: { fill: C.white, stroke: C.ink },
  change: { fill: C.white, stroke: C.ink },
  new: { fill: ink(0.02), stroke: ink(0.55), dash: "4,3" },
  focal: { fill: C.tint, stroke: C.accent },
  focalNew: { fill: C.tint, stroke: C.accent, dash: "4,3" },
  store: { fill: ink(0.05), stroke: C.muted },
  ext: { fill: ink(0.03), stroke: ink(0.35) },
  input: { fill: "rgba(72,101,129,0.10)", stroke: C.soft },
};

function node({ x, y, w, h, tag, name, sub = [], kind = "exist" }) {
  const k = KINDS[kind];
  const subs = Array.isArray(sub) ? sub : [sub];
  const tw = Math.ceil(tag.length * 7 * 0.62 + 10);
  const cx = x + w / 2;
  const block = 16 + subs.length * 13;
  const top = y + (h - block) / 2 + 12 + (h > 60 ? 4 : 2);
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${C.paper}"/>`;
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${k.fill}" stroke="${k.stroke}" stroke-width="1"${k.dash ? ` stroke-dasharray="${k.dash}"` : ""}/>`;
  s += `<rect x="${x + 8}" y="${y + 6}" width="${tw}" height="12" rx="2" fill="transparent" stroke="${k.stroke}" stroke-opacity="0.5" stroke-width="0.8"/>`;
  s += `<text x="${x + 8 + tw / 2}" y="${y + 15}" fill="${k.stroke}" font-size="7" font-family="${F.mono}" text-anchor="middle" letter-spacing="0.08em">${esc(tag)}</text>`;
  s += `<text x="${cx}" y="${top + 6}" fill="${C.ink}" font-size="12" font-weight="600" font-family="${F.sans}" text-anchor="middle">${esc(name)}</text>`;
  subs.forEach((t, i) => (s += `<text x="${cx}" y="${top + 22 + i * 13}" fill="${C.muted}" font-size="9" font-family="${F.mono}" text-anchor="middle">${esc(t)}</text>`));
  return s;
}

// Orthogonal path through axis-aligned points with r=8 rounded corners.
function path(pts, { color = C.muted, marker = "arrow", dash, width = 1.2 } = {}) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (i < pts.length - 1) {
      const [px, py] = pts[i - 1], [nx, ny] = pts[i + 1];
      const a = [Math.sign(x - px), Math.sign(y - py)], b = [Math.sign(nx - x), Math.sign(ny - y)];
      d += ` L${x - a[0] * 8},${y - a[1] * 8} Q${x},${y} ${x + b[0] * 8},${y + b[1] * 8}`;
    } else d += ` L${x},${y}`;
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ""}${marker ? ` marker-end="url(#${marker})"` : ""}/>`;
}

// Masked arrow label. anchor: middle | start | end. y is the text baseline.
function label(x, y, text, anchor = "middle", color = C.soft) {
  const w = Math.ceil(text.length * 8 * 0.62 + 10);
  const rx = anchor === "middle" ? x - w / 2 : anchor === "start" ? x - 5 : x - w + 5;
  return `<rect x="${rx}" y="${y - 9}" width="${w}" height="12" rx="2" fill="${C.paper}"/><text x="${x}" y="${y}" fill="${color}" font-size="8" font-family="${F.mono}" text-anchor="${anchor}" letter-spacing="0.06em">${esc(text)}</text>`;
}

function zone({ x, y, w, h, text, dash }) {
  const lw = Math.ceil(text.length * 7 * 0.62 + 14);
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${ink(0.02)}" stroke="${ink(0.18)}" stroke-width="0.8"${dash ? ` stroke-dasharray="${dash}"` : ""}/>` +
    `<rect x="${x + w / 2 - lw / 2}" y="${y + 4}" width="${lw}" height="12" rx="2" fill="${C.paper}"/>` +
    `<text x="${x + w / 2}" y="${y + 13}" fill="${C.soft}" font-size="7" font-family="${F.mono}" text-anchor="middle" letter-spacing="0.14em">${esc(text)}</text>`;
}

const callout = (x, y, lines) =>
  lines.map((t, i) => `<text x="${x}" y="${y + i * 18}" fill="${C.muted}" font-size="14" font-style="italic" font-family="${F.serif}">${esc(t)}</text>`).join("");

function legend(y, W, items) {
  let s = `<line x1="30" y1="${y - 8}" x2="${W - 30}" y2="${y - 8}" stroke="${ink(0.12)}" stroke-width="0.8"/>`;
  s += `<text x="30" y="${y + 12}" fill="${C.muted}" font-size="8" font-family="${F.mono}" letter-spacing="0.14em">LEGEND</text>`;
  items.forEach((it, i) => {
    const x = 110 + i * 150;
    if (it.line) s += `<line x1="${x}" y1="${y + 9}" x2="${x + 24}" y2="${y + 9}" stroke="${it.line}" stroke-width="1.2"${it.dash ? ` stroke-dasharray="${it.dash}"` : ""}/>`;
    else {
      const k = KINDS[it.kind];
      s += `<rect x="${x}" y="${y + 3}" width="24" height="12" rx="2" fill="${k.fill}" stroke="${k.stroke}" stroke-width="1"${k.dash ? ` stroke-dasharray="${k.dash}"` : ""}/>`;
    }
    s += `<text x="${x + 32}" y="${y + 12}" fill="${C.ink}" font-size="9" font-family="${F.mono}">${esc(it.label)}</text>`;
  });
  return s;
}

function page(slug, eyebrow, title, desc, W, H, body, caption) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500;600&family=Noto+Serif:ital@0;1&display=swap" rel="stylesheet">
<style>
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: ${F.sans}; background: ${C.paper}; color: ${C.ink}; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 3rem 2rem; }
.frame { max-width: 1200px; width: 100%; }
.diagram-container { width: 100%; overflow-x: auto; }
.eyebrow { font-family: ${F.mono}; font-size: 0.66rem; font-weight: 500; letter-spacing: 0.18em; text-transform: uppercase; color: ${C.muted}; margin-bottom: 0.5rem; }
h1 { font-family: ${F.serif}; font-size: clamp(1.5rem, 2.4vw + 0.75rem, 2rem); font-weight: 400; letter-spacing: -0.02em; line-height: 1.15; margin-bottom: 1.5rem; }
.caption { margin-top: 1rem; max-width: 72ch; font-size: 0.9rem; line-height: 1.5; color: ${C.soft}; }
svg { width: 100%; min-width: ${W}px; display: block; }
@media print { .diagram-container { overflow-x: visible; } svg { min-width: 0; } }
</style>
</head>
<body>
<div class="frame">
<p class="eyebrow">${esc(eyebrow)} · Flow audit · 3 Dec 2026</p>
<h1>${esc(title)}</h1>
<div class="diagram-container">
<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="${slug}-title ${slug}-desc">
<title id="${slug}-title">${esc(title)}</title>
<desc id="${slug}-desc">${esc(desc)}</desc>
<defs>
<marker id="arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="${C.muted}"/></marker>
<marker id="arrow-accent" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="${C.accent}"/></marker>
<marker id="arrow-link" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="${C.link}"/></marker>
</defs>
<rect width="100%" height="100%" fill="${C.paper}"/>
${body}
</svg>
</div>
${caption ? `<p class="caption">${esc(caption)}</p>` : ""}
</div>
</body>
</html>
`;
  writeFileSync(`${OUT}/${slug}.html`, html);
}

/* ---------- shared architecture skeleton ---------- */
const ROWS = [120, 224, 304, 384, 464]; // module centre y
const MOD = { x: 360, w: 240, h: 56 };
const TALL = { y: 92, h: 400 };
function archBody(next, mods, mongo, esewa, zoneText, extra) {
  let s = zone({ x: 344, y: 164, w: 272, h: 344, text: zoneText, dash: "4,4" });
  // arrows first
  mods.forEach((m, i) => {
    if (m.fromNext) s += path([[240, ROWS[i]], [MOD.x, ROWS[i]]], { color: C.link, marker: "arrow-link" });
    s += path([[MOD.x + MOD.w, ROWS[i]], [720, ROWS[i]]]);
  });
  s += path([[480, 492], [480, 548]], { color: C.link, marker: "arrow-link" });
  s += label(490, 524, "STATUS API", "start");
  s += extra.arrows ?? "";
  s += node({ x: 40, y: TALL.y, w: 200, h: TALL.h, ...next });
  mods.forEach((m, i) => (s += node({ x: MOD.x, y: ROWS[i] - 28, w: MOD.w, h: MOD.h, ...m })));
  s += node({ x: 720, y: TALL.y, w: 200, h: TALL.h, ...mongo });
  s += node({ x: 380, y: 548, w: 200, h: 56, ...esewa });
  return s + (extra.after ?? "");
}

/* 1. Existing architecture */
page("01-existing-architecture", "Architecture · as built", "Flow today: what the code actually does",
  "Existing Flow architecture: a Next.js client calling an Express API whose auth, owner-scoped CRUD, reports, admin and payment modules share one MongoDB Atlas database, with payments checked against the eSewa sandbox.",
  960, 700,
  archBody(
    { tag: "WEB", name: "Next.js 16 app", sub: ["16 routes, client-side", "JWT in localStorage", "Tailwind 4 · two themes"], kind: "exist" },
    [
      { tag: "API", name: "Auth", sub: "register · login · me · rate-limited", fromNext: true },
      { tag: "API", name: "Owner-scoped CRUD", sub: "crudRouter · 5 resources", kind: "focal", fromNext: true },
      { tag: "API", name: "Dashboard + analytics", sub: "aggregation on read", fromNext: true },
      { tag: "API", name: "Admin", sub: "requireAdmin · stats · users", fromNext: true },
      { tag: "API", name: "Payments", sub: "eSewa ePay v2 · idempotent", fromNext: true },
    ],
    { tag: "DB", name: "MongoDB Atlas", sub: ["Mongoose 9.7.3", "7 collections", "users · subjects", "assignments · expenses", "workouts · goals", "payments"], kind: "store" },
    { tag: "EXT", name: "eSewa UAT", sub: "rc-epay.esewa.com.np", kind: "ext" },
    "BEARER JWT REQUIRED",
    {
      arrows: path([[140, 492], [140, 576], [380, 576]], { color: C.link, marker: "arrow-link", dash: "5,4" }) + label(260, 564, "SIGNED FORM"),
      after: callout(640, 584, ["Git has only auth + error handling.", "Everything else is uncommitted."]) +
        legend(640, 960, [{ kind: "exist", label: "Exists" }, { kind: "focal", label: "Reuse core" }, { kind: "store", label: "Data store" }, { kind: "ext", label: "External" }, { line: C.link, label: "HTTP call" }]),
    },
  ),
  "Verified 3 Dec 2026: backend typechecks, 2/2 unit tests pass, frontend production build passes. The browser posts the signed form to eSewa directly; the API re-checks the result through eSewa's status API before granting anything.");

/* 2. Proposed architecture */
page("02-proposed-architecture", "Architecture · proposed", "Flow for submission: same stack, five changed modules, one new",
  "Proposed Flow architecture keeping Next.js, Express and MongoDB, changing auth, admin, student modules and payments, and adding a plans and entitlements module that enforces subscription limits.",
  960, 700,
  archBody(
    { tag: "WEB · CHANGE", name: "Next.js 16 app", sub: ["one theme, new palette", "workspace · reports", "profile · plans", "admin audit pages"], kind: "change" },
    [
      { tag: "API · CHANGE", name: "Auth + profile", sub: "status check · edit · password", kind: "change", fromNext: true },
      { tag: "API · CHANGE", name: "Admin + audit log", sub: "search · suspend · plans · logs", kind: "change", fromNext: true },
      { tag: "API · CHANGE", name: "Student modules", sub: "academic · transactions · fitness", kind: "change", fromNext: true },
      { tag: "NEW", name: "Plans + entitlements", sub: "limits from Plan config", kind: "focalNew" },
      { tag: "API · CHANGE", name: "eSewa payments", sub: "verified → subscription row", kind: "change", fromNext: true },
    ],
    { tag: "DB", name: "MongoDB Atlas", sub: ["existing 7 collections", "+ plans (new)", "+ subscriptions (new)", "+ auditlogs (new)", "additive fields only"], kind: "store" },
    { tag: "EXT", name: "eSewa UAT only", sub: "EPAYTEST · test IDs", kind: "ext" },
    "BEARER JWT + ACTIVE ACCOUNT",
    {
      arrows: path([[440, 332], [440, 356]]) + label(432, 347, "CHECK LIMIT", "end") +
        path([[520, 436], [520, 412]], { color: C.accent, marker: "arrow-accent" }) + label(530, 427, "GRANT PLAN", "start"),
      after: callout(640, 584, ["No new services, queues or cron jobs.", "Expiry is computed when it is read."]) +
        legend(640, 960, [{ kind: "exist", label: "Unchanged" }, { kind: "change", label: "Changed" }, { kind: "new", label: "New" }, { kind: "store", label: "Data store" }, { kind: "ext", label: "External" }]),
    },
  ),
  "Changed nodes carry a CHANGE tag; the dashed node does not exist yet. Admin routes stay behind requireAdmin, and admins still cannot read students' private records.");

/* ---------- sequence helpers ---------- */
function actors(list, W) {
  return list.map(([x, tag, name, kind]) => node({ x: x - 80, y: 64, w: 160, h: 48, tag, name, kind })).join("");
}
const lifeline = (x, top, bottom) => `<line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}" stroke="${ink(0.22)}" stroke-width="1" stroke-dasharray="3,3"/>`;
const bar = (x, top, bottom) => `<rect x="${x - 4}" y="${top}" width="8" height="${bottom - top}" fill="${ink(0.06)}" stroke="${C.muted}" stroke-width="0.8"/>`;
function msg(x1, x2, y, text, opt = {}) {
  const dir = Math.sign(x2 - x1);
  const end = x2 - dir * 4;
  const color = opt.color ?? C.muted;
  return `<line x1="${x1 + dir * 4}" y1="${y}" x2="${end}" y2="${y}" stroke="${color}" stroke-width="1.2"${opt.dash ? ` stroke-dasharray="5,4"` : ""} marker-end="url(#${opt.marker ?? "arrow"})"/>` +
    label((x1 + x2) / 2, y - 10, text, "middle", opt.labelColor ?? C.soft);
}
function selfMsg(x, y, text) {
  return `<path d="M${x + 4},${y} H${x + 28} Q${x + 36},${y} ${x + 36},${y + 8} Q${x + 36},${y + 16} ${x + 28},${y + 16} H${x + 6}" fill="none" stroke="${C.muted}" stroke-width="1.2" marker-end="url(#arrow)"/>` +
    label(x + 48, y + 12, text, "start");
}
function frame(x, y, w, h, op) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${ink(0.02)}" stroke="${ink(0.22)}" stroke-width="1"/>` +
    `<rect x="${x}" y="${y}" width="40" height="16" rx="2" fill="${C.paper}" stroke="${ink(0.22)}" stroke-width="1"/>` +
    `<text x="${x + 20}" y="${y + 12}" fill="${C.muted}" font-size="8" font-family="${F.mono}" text-anchor="middle" letter-spacing="0.12em">${op}</text>`;
}
const guard = (x, y, t) => `<text x="${x}" y="${y}" fill="${C.muted}" font-size="8" font-family="${F.mono}" letter-spacing="0.04em">${esc(t)}</text>`;
const divider = (x1, x2, y) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${ink(0.2)}" stroke-width="1" stroke-dasharray="4,3"/>`;

/* 3. Auth flow */
{
  const B = 120, A = 360, H = 600, M = 840;
  let s = frame(88, 440, 784, 196, "ALT");
  s += [B, A, H, M].map((x) => lifeline(x, 112, 652)).join("");
  s += bar(A, 152, 624) + bar(H, 480, 528);
  s += msg(B, A, 160, "POST LOGIN", { color: C.link, marker: "arrow-link" });
  s += msg(A, M, 192, "FIND USER");
  s += msg(M, A, 224, "BCRYPT HASH", { dash: true });
  s += selfMsg(A, 240, "COMPARE");
  s += msg(A, B, 296, "JWT · 1 DAY", { dash: true });
  s += msg(B, A, 344, "BEARER REQUEST", { color: C.link, marker: "arrow-link" });
  s += selfMsg(A, 360, "VERIFY HS256");
  s += msg(A, M, 416, "STATUS (NEW)");
  s += guard(100, 472, "[active, role allowed]");
  s += msg(A, H, 488, "OWNER = USERID");
  s += msg(H, M, 520, "QUERY BY OWNER");
  s += msg(H, B, 552, "200 OWN DATA", { color: C.accent, marker: "arrow-accent", labelColor: C.accent });
  s += divider(96, 864, 572);
  s += guard(100, 592, "[suspended or not admin]");
  s += msg(A, B, 616, "401/403 (NEW)", { dash: true });
  s += actors([[B, "USER", "Browser", "input"], [A, "API · CHANGE", "Express API", "change"], [H, "API", "Route handler", "exist"], [M, "DB", "MongoDB", "store"]]);
  s += callout(40, 692, ["Admin routes add requireAdmin, which reads the role from the database, not the token."]);
  s += legend(724, 960, [{ line: C.link, label: "Request" }, { line: C.muted, dash: "5,4", label: "Return" }, { line: C.accent, label: "Success path" }, { kind: "change", label: "Changed actor" }]);
  page("03-auth-flow", "Sequence · auth", "Login, then every protected request",
    "Sequence showing login with bcrypt and a one-day JWT, then a protected request that verifies the token, loads account status (new), and queries only the caller's own records.",
    960, 780, s, "Steps marked (NEW) are proposed: today the middleware trusts any valid token for its full day, so a suspended or deleted account keeps access until expiry.");
}

/* 4. Academic ER */
{
  const ent = (x, y, w, name, fields, kind) => {
    const k = KINDS[kind];
    const h = 40 + fields.length * 16 + 8;
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${C.paper}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${k.fill}" stroke="${k.stroke}" stroke-width="1"/>`;
    s += `<rect x="${x + 8}" y="${y + 6}" width="44" height="12" rx="2" fill="transparent" stroke="${k.stroke}" stroke-opacity="0.5" stroke-width="0.8"/><text x="${x + 30}" y="${y + 15}" fill="${k.stroke}" font-size="7" font-family="${F.mono}" text-anchor="middle" letter-spacing="0.08em">ENTITY</text>`;
    s += `<text x="${x + 12}" y="${y + 33}" fill="${C.ink}" font-size="12" font-weight="600" font-family="${F.sans}">${name}</text>`;
    s += `<line x1="${x}" y1="${y + 40}" x2="${x + w}" y2="${y + 40}" stroke="${k.stroke}" stroke-opacity="0.3" stroke-width="0.8"/>`;
    fields.forEach((f, i) => {
      const isNew = f.startsWith("+");
      s += `<text x="${x + 12}" y="${y + 56 + i * 16}" fill="${isNew ? C.accent : C.muted}" font-size="9" font-family="${F.mono}"${isNew ? ` font-weight="600"` : ""}>${esc(f)}</text>`;
    });
    return s;
  };
  let s = "";
  // relationships first
  s += path([[280, 112], [360, 112]], { marker: null }) + label(320, 102, "OWNS");
  s += `<text x="288" y="128" fill="${C.soft}" font-size="8" font-family="${F.mono}">1</text><text x="344" y="128" fill="${C.soft}" font-size="8" font-family="${F.mono}">N</text>`;
  s += path([[600, 112], [680, 112]], { marker: null }) + label(640, 102, "CONTAINS");
  s += `<text x="608" y="128" fill="${C.soft}" font-size="8" font-family="${F.mono}">1</text><text x="664" y="128" fill="${C.soft}" font-size="8" font-family="${F.mono}">N</text>`;
  s += path([[160, 248], [160, 344], [800, 344], [800, 232]], { marker: null, dash: "5,4" }) + label(480, 334, "OWNER (DENORMALISED)");
  s += ent(40, 72, 240, "User", ["# _id", "name · email (unique)", "password (bcrypt, hidden)", "role: user | admin", "plan: free | pro", "+ status: active | suspended", "+ planExpiresAt", "+ weeklyActivityGoal"], "exist");
  s += ent(360, 72, 240, "Subject", ["# _id", "→ owner", "name (unique per owner)", "+ semester (label)", "+ description"], "focal");
  s += ent(680, 72, 240, "Assignment", ["# _id", "→ owner · → subject", "title · dueDate", "status: pending | in-progress | done", "link (optional http/https)", "+ description", "+ notes (plain text topic)"], "exist");
  s += callout(40, 392, ["Semester is a label on Subject, not a new collection: one optional field, no migration."]);
  s += legend(432, 960, [{ kind: "exist", label: "Entity" }, { kind: "focal", label: "Workspace root" }, { line: C.muted, label: "Relationship" }, { line: C.muted, dash: "5,4", label: "Owner field" }]);
  s += `<text x="${110 + 4 * 150}" y="444" fill="${C.accent}" font-size="9" font-family="${F.mono}" font-weight="600">+ field = proposed</text>`;
  page("04-academic-model", "ER · academic workspace", "Academic workspace: subjects grouped by semester, assignments inside",
    "Data model where a user owns subjects labelled by semester and each subject contains assignments with a deadline, status, optional link and new description and notes fields.",
    960, 480, s, "All proposed fields are optional with defaults, so the 7 subjects and 7 assignments already in the database stay valid. Status values stay as stored; the UI shows done as Completed.");
}

/* 5. Transactions flow */
{
  const y = 96, h = 72, w = 144, xs = [24, 216, 408, 600, 792];
  let s = "";
  for (let i = 0; i < 4; i++) s += path([[xs[i] + w, y + h / 2], [xs[i + 1], y + h / 2]], i === 3 ? { color: C.accent, marker: "arrow-accent" } : {});
  s += path([[480, 264], [480, y + h]], { dash: "5,4" }) + label(490, 220, "SET TYPE ONCE", "start");
  s += node({ x: xs[0], y, w, h, tag: "USER", name: "Transaction form", sub: ["income or expense", "amount · date · note"], kind: "input" });
  s += node({ x: xs[1], y, w, h, tag: "API · CHANGE", name: "POST /expenses", sub: ["zod validation", "category fits type"], kind: "change" });
  s += node({ x: xs[2], y, w, h, tag: "DB · CHANGE", name: "expenses", sub: ["+ type field", "same collection"], kind: "store" });
  s += node({ x: xs[3], y, w, h, tag: "API · CHANGE", name: "Summary API", sub: ["$match owner, type, date", "$group category, week"], kind: "focal" });
  s += node({ x: xs[4], y, w, h, tag: "WEB · CHANGE", name: "Reports page", sub: ["income · spent", "balance · by category"], kind: "change" });
  s += node({ x: 400, y: 264, w: 160, h: 56, tag: "NEW", name: "Migration script", sub: "type = expense if missing", kind: "new" });
  s += callout(40, 376, ["Every spend aggregation (dashboard, analytics, summary, admin) must add", "type = expense, or income is silently counted as spending."]);
  s += legend(432, 960, [{ kind: "input", label: "User input" }, { kind: "change", label: "Changed" }, { kind: "new", label: "New" }, { kind: "store", label: "Data store" }, { kind: "focal", label: "Report core" }]);
  page("05-transactions-flow", "Data flow · transactions", "Income and expenses: one collection, reports computed on read",
    "Data flow where a transaction form posts income or expenses to the existing expenses collection, a one-time migration labels old records as expenses, and a summary API aggregates totals, balance and categories for the reports page.",
    960, 480, s, "Keeping the existing collection avoids renaming live data. Weekly and monthly totals reuse the $dateToString grouping already in analytics.route.ts.");
}

/* 6. Payment sequence */
{
  const B = 100, A = 340, D = 580, E = 840;
  let s = frame(68, 476, 804, 168, "ALT");
  s += [B, A, D, E].map((x) => lifeline(x, 112, 660)).join("");
  s += bar(A, 152, 632) + bar(E, 264, 304);
  s += msg(B, A, 160, "INITIATE + KEY", { color: C.link, marker: "arrow-link" });
  s += msg(A, D, 192, "PAYMENT PENDING");
  s += msg(A, B, 224, "SIGNED FORM", { dash: true });
  s += msg(B, E, 264, "POST FORM", { color: C.link, marker: "arrow-link" });
  s += msg(E, B, 304, "REDIRECT DATA", { dash: true });
  s += msg(B, A, 344, "VERIFY DATA", { color: C.link, marker: "arrow-link" });
  s += selfMsg(A, 360, "HMAC + AMOUNT");
  s += msg(A, E, 416, "STATUS CHECK", { color: C.link, marker: "arrow-link" });
  s += msg(E, A, 448, "STATUS", { dash: true });
  s += guard(80, 508, "[status COMPLETE]");
  s += msg(A, D, 528, "FLIP + SUB (NEW)");
  s += msg(A, B, 560, "PLAN ACTIVE", { color: C.accent, marker: "arrow-accent", labelColor: C.accent });
  s += divider(76, 864, 580);
  s += guard(80, 600, "[failed, cancelled, not found]");
  s += msg(A, B, 624, "NO UPGRADE", { dash: true });
  s += actors([[B, "USER", "Browser", "input"], [A, "API · CHANGE", "Flow API", "change"], [D, "DB", "MongoDB", "store"], [E, "EXT · UAT", "eSewa sandbox", "ext"]]);
  s += callout(40, 700, ["Only the request that atomically flips PENDING grants Premium; repeats return the stored result."]);
  s += legend(732, 960, [{ line: C.link, label: "Request" }, { line: C.muted, dash: "5,4", label: "Return" }, { line: C.accent, label: "Success path" }, { kind: "ext", label: "Sandbox only" }]);
  page("06-subscription-payment", "Sequence · eSewa UAT", "Upgrading to Premium through the eSewa sandbox",
    "Sequence where the browser gets a signed eSewa form from the Flow API, pays in the eSewa sandbox, and the API verifies the redirect signature, amount and server-to-server status before creating a subscription.",
    960, 788, s, "Everything above the ALT frame exists and typechecks, but no payment in the database has ever reached COMPLETE (6 of 6 are PENDING), so the full loop is unproven. FLIP + SUB is proposed: today success sets plan = pro forever, with no expiry or history.");
}

/* 7. Permission matrix */
{
  const rows = [
    ["Own profile and password", ["Edit", "rw", true], ["Edit own", "rw", true]],
    ["Own academic, money, fitness data", ["Full", "full"], ["Own only", "full"]],
    ["Another student's private records", ["None", "none"], ["None", "focal"]],
    ["Aggregate usage statistics", ["None", "none"], ["Read", "read"]],
    ["Student accounts", ["None", "none"], ["Search, suspend", "rw", true]],
    ["Roles and plan assignment", ["None", "none"], ["Change, audited", "rw", true]],
    ["Subscription plan settings", ["View prices", "read", true], ["Edit", "rw", true]],
    ["Payment records", ["Own", "read"], ["All, read only", "read"]],
    ["Audit log", ["None", "none"], ["Read", "read", true]],
  ];
  const fills = { full: ink(0.12), rw: ink(0.07), read: ink(0.03), none: C.paper, focal: C.tint };
  const X0 = 40, X1 = 440, X2 = 680, X3 = 920, Y0 = 72, RH = 40;
  let s = `<text x="${X0 + 12}" y="${Y0 + 24}" fill="${C.soft}" font-size="8" font-family="${F.mono}" letter-spacing="0.14em">RESOURCE</text>`;
  [["STUDENT", X1], ["ADMINISTRATOR", X2]].forEach(([t, x]) => (s += `<text x="${x + 120}" y="${Y0 + 24}" fill="${C.ink}" font-size="9" font-weight="600" font-family="${F.mono}" text-anchor="middle" letter-spacing="0.14em">${t}</text>`));
  rows.forEach(([name, ...cells], r) => {
    const y = Y0 + 40 + r * RH;
    s += `<line x1="${X0}" y1="${y}" x2="${X3}" y2="${y}" stroke="${ink(0.12)}" stroke-width="0.8"/>`;
    s += `<text x="${X0 + 12}" y="${y + 24}" fill="${C.ink}" font-size="11" font-weight="600" font-family="${F.sans}">${esc(name)}</text>`;
    cells.forEach(([v, lvl, isNew], c) => {
      const x = c ? X2 : X1;
      const focal = lvl === "focal";
      s += `<rect x="${x + 8}" y="${y + 6}" width="224" height="28" rx="4" fill="${fills[lvl]}" stroke="${focal ? C.accent : lvl === "none" ? ink(0.25) : ink(0.18)}" stroke-width="1"${lvl === "none" ? ` stroke-dasharray="3,3"` : ""}/>`;
      s += `<text x="${x + 120}" y="${y + 24}" fill="${focal ? C.accent : lvl === "none" ? C.soft : C.ink}" font-size="10" font-family="${F.mono}" text-anchor="middle"${focal ? ` font-weight="600"` : ""}>${esc(v)}</text>`;
      if (isNew) s += `<rect x="${x + 196}" y="${y + 14}" width="28" height="12" rx="2" fill="transparent" stroke="${ink(0.5)}" stroke-width="0.8" stroke-dasharray="2,2"/><text x="${x + 210}" y="${y + 23}" fill="${C.ink}" font-size="7" font-family="${F.mono}" text-anchor="middle" letter-spacing="0.08em">NEW</text>`;
    });
  });
  const yEnd = Y0 + 40 + rows.length * RH;
  s += `<line x1="${X0}" y1="${yEnd}" x2="${X3}" y2="${yEnd}" stroke="${ink(0.12)}" stroke-width="0.8"/>`;
  s += callout(X0, yEnd + 36, ["Enforced in Express middleware and queries, not by hiding buttons in the UI."]);
  const ly = yEnd + 72;
  s += `<line x1="30" y1="${ly - 8}" x2="930" y2="${ly - 8}" stroke="${ink(0.12)}" stroke-width="0.8"/><text x="30" y="${ly + 12}" fill="${C.muted}" font-size="8" font-family="${F.mono}" letter-spacing="0.14em">LEGEND</text>`;
  [["full", "Full"], ["rw", "Read + write"], ["read", "Read"], ["none", "No access"]].forEach(([k, t], i) => {
    const x = 110 + i * 150;
    s += `<rect x="${x}" y="${ly + 3}" width="24" height="12" rx="2" fill="${fills[k]}" stroke="${ink(0.25)}" stroke-width="1"${k === "none" ? ` stroke-dasharray="3,3"` : ""}/><text x="${x + 32}" y="${ly + 12}" fill="${C.ink}" font-size="9" font-family="${F.mono}">${t}</text>`;
  });
  s += `<rect x="710" y="${ly + 3}" width="28" height="12" rx="2" fill="transparent" stroke="${ink(0.5)}" stroke-width="0.8" stroke-dasharray="2,2"/><text x="724" y="${ly + 12}" fill="${C.ink}" font-size="7" font-family="${F.mono}" text-anchor="middle">NEW</text><text x="746" y="${ly + 12}" fill="${C.ink}" font-size="9" font-family="${F.mono}">Proposed</text>`;
  page("07-admin-permissions", "Security matrix · roles", "Who can do what: students and administrators",
    "Permission matrix showing that students fully control their own records, administrators manage accounts, plans, payments and audit logs, and neither role can read another student's private records.",
    960, ly + 40, s, "Today the admin API already exposes only counts, never record contents. Cells tagged NEW do not exist yet.");
}

/* 8. Roadmap Gantt */
{
  const slots = ["THU PM", "FRI AM", "FRI PM", "SAT AM", "SAT PM", "SUN AM", "SUN PM", "MON AM"];
  const L = 280, R = 940, pitch = (R - L) / slots.length;
  const phases = [
    ["SAFETY FIRST", [["Commit work · rotate secret · audit fix", 0, 0.4]]],
    ["P0 BUILD", [
      ["Plans, subscriptions, entitlements", 0.4, 1.6, true],
      ["Academic workspace", 1.6, 2.8],
      ["Income + weekly/monthly reports", 2.8, 3.8],
      ["Account status + profile", 3.8, 4.4],
      ["Fitness notes + weekly goal", 4.4, 4.9],
      ["Admin: search, suspend, plans, audit", 4.9, 5.9],
      ["eSewa link + UAT run (you, browser)", 5.9, 6.4],
    ]],
    ["FINISH", [["Palette + UI consistency pass", 6.4, 7.0], ["Docs, demo data, rehearsal", 7.0, 7.6], ["Buffer", 7.6, 8.0]]],
  ];
  let s = "";
  slots.forEach((t, i) => {
    s += `<text x="${L + i * pitch + pitch / 2}" y="56" fill="${C.soft}" font-size="8" font-family="${F.mono}" text-anchor="middle" letter-spacing="0.06em">${t}</text>`;
    s += `<line x1="${L + i * pitch}" y1="64" x2="${L + i * pitch}" y2="${64 + 11 * 40 + 3 * 24 + 8}" stroke="${ink(0.06)}" stroke-width="0.8"/>`;
  });
  s += `<line x1="20" y1="64" x2="${R}" y2="64" stroke="${ink(0.15)}" stroke-width="0.8"/>`;
  let y = 76;
  for (const [ph, tasks] of phases) {
    s += zone({ x: 20, y, w: R - 20, h: tasks.length * 40 + 20, text: ph }).replace(`x="${20 + (R - 20) / 2}"`, `x="${20 + (R - 20) / 2}"`);
    y += 20;
    for (const [name, a, b, focal] of tasks) {
      s += `<text x="32" y="${y + 25}" fill="${C.ink}" font-size="11" font-weight="600" font-family="${F.sans}">${esc(name)}</text>`;
      const x = L + a * pitch, w = (b - a) * pitch;
      s += `<rect x="${x}" y="${y + 8}" width="${w}" height="24" rx="4" fill="${focal ? C.tint : "rgba(72,101,129,0.15)"}" stroke="${focal ? C.accent : C.muted}" stroke-width="1"/>`;
      y += 40;
    }
    y += 4;
  }
  s += `<line x1="${R}" y1="64" x2="${R}" y2="${y}" stroke="${C.accent}" stroke-width="1" stroke-dasharray="4,3"/>`;
  s += label(R, y + 14, "DEMO MON 7 DEC", "end", C.accent);
  s += callout(32, y + 48, ["Critical path: entitlements first, because limits, payments and admin plans all read them."]);
  s += legend(y + 84, 960, [{ kind: "input", label: "P0 / finish task" }, { kind: "focal", label: "Critical path" }, { line: C.accent, dash: "4,3", label: "Submission" }]);
  page("08-roadmap", "Gantt · deadline plan", "Four days to Monday: build order for the P0 scope",
    "Half-day plan from Thursday 3 December to Monday 7 December 2026: secure and commit first, then subscriptions, academic workspace, income reports, account status, fitness goals, admin, eSewa test, UI pass, docs and a buffer.",
    960, y + 124, s, "Estimates assume one developer working with an AI assistant, about 9 focused hours a day. P1 and P2 items are not scheduled; they start only if a slot finishes early.");
}

console.log("ok");
