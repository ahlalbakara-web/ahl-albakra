// Import ahl-export.json (from export-from-sheets.gs) into Supabase.
// Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node import.mjs ahl-export.json [--dry-run]
// Never commit the key or the export file (contains password hashes).
import { readFileSync } from "node:fs";
const file = process.argv[2], dry = process.argv.includes("--dry-run");
if (!file) { console.error("usage: node import.mjs <ahl-export.json> [--dry-run]"); process.exit(1); }
const src = JSON.parse(readFileSync(file, "utf8"));
const bool = (v) => v === true || v === "TRUE" || v === "true" || v === 1;
const clean = (v) => v === "" || v == null ? null : String(v).replace(/^'/, "");
const day = (v) => clean(v)?.slice(0, 10) ?? null;
const ts = (v) => { const s = clean(v); return s && !isNaN(Date.parse(s)) ? new Date(s).toISOString() : null; };
const json = (s) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

const tables = {
  users: (src.Users || []).map(u => ({ id: u.id, role: u.role, name: u.name, username: u.username, phone: clean(u.phone) || "", email: u.email || "", groupId: u.groupId || "", active: bool(u.active), salt: u.salt, hash: u.hash, mustChange: bool(u.mustChange), createdBy: u.createdBy || "", createdAt: ts(u.createdAt), lastLogin: ts(u.lastLogin) })),
  groups: (src.Groups || []).map(g => ({ id: g.id, name: g.name, teacherId: g.teacherId, active: bool(g.active), createdAt: ts(g.createdAt) })),
  sessions: [], // do not migrate sessions: everyone signs in once after switch
  progress: (src.Progress || []).map(p => ({ userId: p.userId, data: json([p.data, p.data2, p.data3, p.data4, p.data5].map(x => x || "").join("")), summary: json(p.summary), updatedAt: ts(p.updatedAt) })),
  attendance: (src.Attendance || []).map(a => ({ groupId: a.groupId, date: day(a.date), userId: a.userId, status: a.status, by: a.by, at: ts(a.at) })),
  homework: (src.Homework || []).map(h => ({ id: h.id, groupId: h.groupId, text: h.text, due: day(h.due), by: h.by, createdAt: ts(h.createdAt) })),
  notes: (src.Notes || []).map(n => ({ id: n.id, userId: n.userId, teacherId: n.teacherId, date: ts(n.date), note: n.note, grade: clean(n.grade) || "" })),
  records: (src.Records || []).map(r => ({ id: r.id, userId: r.userId, date: day(r.date), from: +r.from, to: +r.to, kind: r.kind, note: r.note || "", by: r.by, at: ts(r.at) })),
  certificates: (src.Certificates || []).map(c => ({ id: c.id, no: c.no, userId: c.userId, date: day(c.date), title: c.title || "", reason: c.reason || "", by: c.by, at: ts(c.at) })),
  audit: (src.Audit || []).map(a => ({ at: ts(a.at) || new Date().toISOString(), actorId: a.actorId, actorName: a.actorName, action: a.action, target: a.target || "", details: a.details || "" })),
};
for (const [t, rows] of Object.entries(tables)) console.log(t, rows.length);
if (dry) { console.log("dry run only"); process.exit(0); }
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) { console.error("set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY"); process.exit(1); }
for (const [t, rows] of Object.entries(tables)) {
  if (!rows.length) continue;
  const r = await fetch(`${URL_}/rest/v1/${t}`, { method: "POST",
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify(rows) });
  if (!r.ok) { console.error(t, r.status, await r.text()); process.exit(1); }
  // verify count
  const c = await fetch(`${URL_}/rest/v1/${t}?select=*`, { method: "HEAD", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Prefer: "count=exact" } });
  console.log(t, "imported", rows.length, "in db:", c.headers.get("content-range"));
}
console.log("done");
