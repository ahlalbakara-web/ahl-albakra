import assert from "node:assert";
import { handleRequest, hashPw } from "../functions/api/index.ts";

let MAX_ROWS = 1000;
// Minimal supabase-js stub: from().select/insert/update().eq/delete().eq/upsert
function stubDb(tables) {
  return { from(table) {
    tables[table] ??= [];
    const rows = tables[table];
    return {
      // Like Supabase: a query never returns more than MAX_ROWS rows, and gives no error
      select: (cols, opt) => {
        let out = [...rows], lo = 0, n = Infinity; const ord = [];
        const q = {
          eq: (c, v) => { out = out.filter(r => r[c] === v); return q; },
          order: (c, o) => { ord.push([c, o?.ascending === false ? -1 : 1]); return q; },
          range: (a, b) => { lo = a; n = b - a + 1; return q; },
          limit: (k) => { n = k; return q; },
          then: (res) => {
            out.sort((x, y) => { for (const [c, d] of ord) if (x[c] !== y[c]) return x[c] < y[c] ? -d : d; return 0; });
            const data = out.slice(lo, lo + Math.min(n, MAX_ROWS)).map(r => cols === "*" ? { ...r } : Object.fromEntries(cols.split(",").map(c => [c, r[c]])));
            res({ data, error: null, count: opt?.count ? out.length : null });
          },
        };
        return q;
      },
      insert: async (row) => { rows.push({ ...row }); return { error: null }; },
      upsert: async (row) => {
        const key = table === "progress" ? "userId" : "key";
        const i = rows.findIndex(r => r[key] === row[key]);
        if (i >= 0) rows[i] = { ...row }; else rows.push({ ...row });
        return { error: null };
      },
      update: (patch) => ({ eq: async (c, v) => { rows.forEach(r => { if (r[c] === v) Object.assign(r, patch); }); return { error: null }; } }),
      delete: () => { const conds = []; const q = { eq: (c, v) => { conds.push([c, v]); return q; },
        then: (res) => { tables[table] = rows.filter(r => !conds.every(([c, v]) => r[c] === v)); res({ error: null }); } }; return q; },
    };
  } };
}
const salt = "s1";
const tables = {
  users: [
    { id: "uadmin", role: "admin", name: "مشرفة", username: "admin", phone: "", email: "", groupId: "", active: true, salt, hash: await hashPw("secret1", salt), mustChange: false },
    { id: "uteach", role: "teacher", name: "معلمة", username: "teach", phone: "", email: "", groupId: "", active: true, salt, hash: await hashPw("secret2", salt), mustChange: false },
    { id: "ustu", role: "student", name: "طالبة", username: "stu", phone: "96512345678", email: "", groupId: "g1", active: true, salt, hash: await hashPw("secret3", salt), mustChange: false },
  ],
  groups: [{ id: "g1", name: "حلقة ١", teacherId: "uteach", active: true }],
  sessions: [], progress: [], attendance: [], homework: [], notes: [], records: [], certificates: [], audit: [], login_fails: [],
};
const db = stubDb(tables);
const call = (action, data = {}) => handleRequest({ action, ...data }, db, {});

// login by username + by phone, wrong password, unknown action, auth gate
let r = await call("login", { login: "admin", password: "secret1" });
assert.equal(r.ok, true); const adminTok = r.token;
r = await call("login", { login: "12345678", password: "secret3" });
assert.equal(r.ok, true, "phone suffix login"); const stuTok = r.token;
assert.equal((await call("login", { login: "admin", password: "wrong" })).ok, false);
assert.equal((await call("nope")).ok, false);
assert.equal((await call("me")).code, "auth");
r = await call("login", { login: "teach", password: "secret2" }); const teachTok = r.token;

// progress save/load + stale guard
await call("saveProgress", { token: stuTok, data: { _t: 100, verses: { 1: { passes: ["2026-12-22"], first: "2026-12-22" } }, quizzes: [] }, summary: { saved: 1, master: 0, review: 0 } });
r = await call("loadProgress", { token: stuTok }); assert.equal(r.data.verses[1].passes.length, 1);
r = await call("saveProgress", { token: stuTok, data: { _t: 50, verses: {} }, summary: {} });
assert.equal(r.stale, true);

// teacher: attendance + undo (empty marks), note, record, cert, report
await call("setAttendance", { token: teachTok, groupId: "g1", date: "2026-12-22", marks: { ustu: "حاضرة" } });
assert.equal(tables.attendance.length, 1);
await call("setAttendance", { token: teachTok, groupId: "g1", date: "2026-12-22", marks: {} });
assert.equal(tables.attendance.length, 0, "attendance undo");
await call("setAttendance", { token: teachTok, groupId: "g1", date: "2026-12-22", marks: { ustu: "حاضرة" } });
assert.equal((await call("addNote", { token: teachTok, userId: "ustu", note: "اختبار" })).ok, true);
assert.equal((await call("addRecord", { token: teachTok, userId: "ustu", kind: "new", from: 1, to: 5, date: "2026-12-22" })).ok, true);
r = await call("addCert", { token: teachTok, userId: "ustu", reason: "اختبار", date: "2026-12-22" });
assert.match(r.certificate.no, /^AB-2026-0001$/);
r = await call("report", { token: teachTok, userId: "ustu", from: "2026-12-01", to: "2026-12-31" });
assert.equal(r.report.newVerses, 5); assert.equal(r.report.attendance.pct, 100);

// permissions: student cannot dash/createUser; teacher cannot audit/allReport
assert.equal((await call("dash", { token: stuTok })).ok, false);
assert.equal((await call("createUser", { token: stuTok, name: "x", username: "xxx", password: "1234" })).ok, false);
assert.equal((await call("audit", { token: teachTok })).ok, false);
assert.equal((await call("allReport", { token: adminTok, from: "2026-12-01", to: "2026-12-31" })).ok, true);
assert.equal((await call("dash", { token: adminTok })).groups[0].count, 1);

// resetVerse + audit written
r = await call("resetVerse", { token: teachTok, userId: "ustu", verse: 1 });
assert.equal(r.changed, true);
assert.ok(tables.audit.length >= 5, "audit entries");
// more than 1000 rows: nothing goes missing, also when the project's limit is lower than our page size
for (let i = 0; i < 2500; i++) {
  tables.sessions.unshift({ token: "old" + i, userId: "ustu", expires: Date.now() + 1e6 });
  tables.audit.push({ id: i + 1, at: "2026-12-22", actorName: "", action: "a" + i, target: "", details: "" });
  tables.attendance.push({ id: i + 1, groupId: "g1", userId: "ustu", date: "2025-01-01", status: "غائبة" });
}
tables.attendance.push({ id: 9999, groupId: "g1", userId: "ustu", date: "2026-11-05", status: "حاضرة" });
for (const m of [1000, 400]) {
  MAX_ROWS = m;
  assert.equal((await call("me", { token: teachTok })).ok, true, "session beyond row 1000");
  r = await call("report", { token: teachTok, userId: "ustu", from: "2026-11-01", to: "2026-11-30" });
  assert.equal(r.report.attendance.days, 1, "attendance beyond row 1000");
}
MAX_ROWS = 1000;
r = await call("audit", { token: adminTok, limit: 5 });
assert.equal(r.items[0].action, "a2499", "newest audit entry first");
// backup: closed without the right key, pages through everything, never exposes sessions
const bk = "k".repeat(40), bcall = (d, env = { BACKUP_KEY: bk }) => handleRequest({ action: "backup", ...d }, db, env);
assert.equal((await bcall({ key: "" }, {})).ok, false, "backup off without secret");
assert.equal((await bcall({ key: "short" }, { BACKUP_KEY: "short" })).ok, false, "short secret refused");
assert.equal((await bcall({ key: "wrong", table: "users" })).ok, false);
assert.equal((await bcall({ key: bk, token: adminTok, table: "sessions" })).ok, false, "sessions not exported");
assert.ok(!(await bcall({ key: bk })).tables.includes("sessions"));
r = await bcall({ key: bk, table: "attendance", from: 1000 });
assert.equal(r.rows.length, 1000); assert.equal(r.total, tables.attendance.length);
// logout kills session
await call("logout", { token: stuTok });
assert.equal((await call("me", { token: stuTok })).code, "auth");
console.log("ALL TESTS PASS");
