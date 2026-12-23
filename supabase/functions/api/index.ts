// رحلة أهل البقرة — Supabase Edge Function replicating Code.gs API exactly.
// Same action names / request / response shapes, so the frontend only changes
// its api URL in js/config.js. Service role only; RLS locked (see migration).
// @ts-ignore Deno / Node test both resolve this at runtime in their env
const VERSION = "1.9-supabase";
const ROLE_AR: any = { admin: "مشرفة", teacher: "معلمة", student: "طالبة" };
const KIND_AR: any = { new: "حفظ جديد", review: "مراجعة", before: "محفوظ قبل المنصة" };
const SESSION_DAYS = 60;
const RUBS = [[1,25],[26,43],[44,59],[60,74],[75,91],[92,105],[106,123],[124,141],[142,157],[158,176],[177,188],[189,202],[203,218],[219,232],[233,242],[243,252],[253,262],[263,271],[272,282],[283,286]];

const now = () => new Date().toISOString();
const uid = (p: string) => p + crypto.randomUUID().replace(/-/g, "").slice(0, 10);
const bool = (v: any) => v === true || v === "TRUE" || v === "true" || v === 1;
const txt = (v: any, max = 200) => String(v ?? "").replace(/^[=+\-@]/, "'$&").trim().slice(0, max);
const digits = (s: any) => String(s || "").replace(/[٠-٩]/g, (d: string) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[۰-۹]/g, (d: string) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
const normPhone = (p: any) => digits(p).replace(/[^\d]/g, "").replace(/^00/, "");
const normUser = (u: any) => digits(u).trim().toLowerCase();
function phoneEq(a: any, b: any) { a = normPhone(a); b = normPhone(b); if (a.length < 7 || b.length < 7) return false; return a.length >= b.length ? a.slice(-b.length) === b : b.slice(-a.length) === a; }
const day = (d: any) => !d ? "" : String(d instanceof Date ? d.toISOString() : d).slice(0, 10);
function dayOf(iso: any) {
  if (!iso) return ""; const s = String(iso);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s); if (isNaN(d.getTime())) return s.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuwait", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
async function sha256(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
// Identical to Code.gs hashPw: 300 rounds, so migrated salt/hash keep working.
async function hashPw(pw: string, salt: string) { let h = salt + "|" + pw; for (let i = 0; i < 300; i++) h = await sha256(h + "|" + salt); return h; }
function need(c: any, msg?: string) { if (!c) throw new Error(msg || "ليس لديكِ صلاحية لهذا الإجراء."); }
function validPw(pw: any) { pw = String(pw || ""); if (pw.length < 4) throw new Error("كلمة المرور لازم تكون ٤ حروف أو أرقام على الأقل."); return pw; }
function rng(r: any) {
  const f = String(r.from || "").slice(0, 10), t = String(r.to || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || !/^\d{4}-\d{2}-\d{2}$/.test(t) || f > t) throw new Error("اختاري فترة صحيحة (من تاريخ إلى تاريخ).");
  return { from: f, to: t };
}
const inRange = (d: string, R: any) => !!d && d >= R.from && d <= R.to;

// ---- tiny data layer over supabase-js (stubbed in tests) ----
// Supabase returns at most 1000 rows per request, silently, so all() reads page by page.
// Oldest-first order matters: callers use "last row" as the newest one.
const PAGE = 1000;
const ORDER: any = {
  users: ["createdAt", "id"], groups: ["createdAt", "id"], progress: ["userId"], attendance: ["id"],
  homework: ["createdAt", "id"], notes: ["date", "id"], records: ["at", "id"], certificates: ["at", "id"], audit: ["id"],
};
async function all(db: any, table: string, cols = "*") {
  const out: any[] = [];
  for (;;) {
    let q = db.from(table).select(cols, { count: "exact" });
    for (const c of ORDER[table]) q = q.order(c, { ascending: true });
    const { data, error, count } = await q.range(out.length, out.length + PAGE - 1);
    if (error) throw new Error(error.message || String(error));
    out.push(...(data || []));
    // Compare with the real count, not PAGE: the project's row limit may be set below 1000.
    if (!data?.length || out.length >= (count ?? 0)) return out;
  }
}
async function one(db: any, table: string, col: string, val: any) {
  const { data, error } = await db.from(table).select("*").eq(col, val).limit(1);
  if (error) throw new Error(error.message || String(error));
  return (data || [])[0];
}
async function ins(db: any, table: string, row: any) {
  const { error } = await db.from(table).insert(row);
  if (error) throw new Error(error.message || String(error));
}
async function upd(db: any, table: string, row: any, col: string, val: any) {
  const { error } = await db.from(table).update(row).eq(col, val);
  if (error) throw new Error(error.message || String(error));
}
async function delWhere(db: any, table: string, conds: any[]) {
  let q = db.from(table).delete();
  for (const [c, v] of conds) q = q.eq(c, v);
  const { error } = await q;
  if (error) throw new Error(error.message || String(error));
}
async function upsert(db: any, table: string, row: any) {
  const { error } = await db.from(table).upsert(row);
  if (error) throw new Error(error.message || String(error));
}

class Ctx {
  db: any; cache: any = {}; me: any = null;
  constructor(db: any) { this.db = db; }
  async rows(t: string, cols = "*") { const k = t + cols; if (!this.cache[k]) this.cache[k] = await all(this.db, t, cols); return this.cache[k]; }
  bust(t: string) { for (const k of Object.keys(this.cache)) if (k.startsWith(t)) delete this.cache[k]; }
  async users() { return this.rows("users"); }
  async groupsAll() { return this.rows("groups"); }
  async userById(id: string) { return (await this.users()).find((u: any) => u.id === id); }
  async log(action: string, target = "", details = "") {
    await ins(this.db, "audit", { at: now(), actorId: this.me.id, actorName: this.me.name + " (" + (ROLE_AR[this.me.role] || this.me.role) + ")", action, target, details });
  }
  async myGroups() { const g = await this.groupsAll(); return isAdmin(this.me) ? g : g.filter((x: any) => x.teacherId === this.me.id); }
  async canGroup(gid: string) { return (await this.myGroups()).some((g: any) => g.id === gid); }
  async canUser(u: any) { if (!u) return false; if (isAdmin(this.me)) return true; return this.me.role === "teacher" && u.role === "student" && await this.canGroup(u.groupId); }
  async groupName(id: string) { const g = (await this.groupsAll()).find((x: any) => x.id === id); return g ? g.name : "—"; }
  async userName(id: string) { const u = await this.userById(id); return u ? u.name : ""; }
  async progOf(id: string) { return (await this.rows("progress")).find((p: any) => p.userId === id); }
  async progSummaries() {
    const out: any = {};
    for (const p of await this.rows("progress", "userId,summary,updatedAt")) out[p.userId] = p;
    return out;
  }
}
const isAdmin = (me: any) => me.role === "admin";
function pub(u: any) {
  return { id: u.id, role: u.role, name: u.name, username: u.username, phone: u.phone ? String(u.phone).replace(/^'/, "") : "", email: u.email, groupId: u.groupId, active: bool(u.active), mustChange: bool(u.mustChange), lastLogin: u.lastLogin, createdAt: u.createdAt };
}
const parseJson = (v: any) => { if (!v) return null; if (typeof v === "object") return v; try { return JSON.parse(v); } catch { return null; } };

async function newSession(ctx: Ctx, u: any) {
  const token = crypto.randomUUID() + crypto.randomUUID();
  await ins(ctx.db, "sessions", { token, userId: u.id, expires: Date.now() + SESSION_DAYS * 864e5 });
  return token;
}
async function touch(ctx: Ctx, u: any) { u.lastLogin = now(); await upd(ctx.db, "users", { lastLogin: u.lastLogin }, "id", u.id); ctx.bust("users"); }
async function auth(ctx: Ctx, token: string) {
  if (!token) return null;
  const s = await one(ctx.db, "sessions", "token", String(token));
  if (!s || +s.expires < Date.now()) return null;
  const u = await ctx.userById(s.userId);
  if (!u || !bool(u.active)) return null;
  u.token = token; return u;
}
async function login(ctx: Ctx, req: any) {
  const key = normUser(req.login), pw = String(req.password || "");
  if (!key || !pw) return { ok: false, error: "اكتبي رقم الموبايل أو اسم المستخدم وكلمة المرور." };
  const fr = await one(ctx.db, "login_fails", "key", key).catch(() => null);
  const fresh = fr && Date.now() - new Date(fr.windowStart).getTime() < 900e3;
  if (fresh && fr.fails >= 8) return { ok: false, error: "محاولات كثيرة خاطئة. انتظري ١٥ دقيقة ثم حاولي مرة أخرى." };
  const ph = normPhone(key);
  const u = (await ctx.users()).find((x: any) => normUser(x.username) === key || phoneEq(x.phone, ph));
  if (!u || await hashPw(pw, u.salt) !== u.hash) {
    await upsert(ctx.db, "login_fails", { key, fails: fresh ? fr.fails + 1 : 1, windowStart: fresh ? fr.windowStart : now() }).catch(() => {});
    return { ok: false, error: "بيانات الدخول غير صحيحة." };
  }
  if (!bool(u.active)) return { ok: false, error: "هذا الحساب موقوف. تواصلي مع معلمتك أو المشرفة." };
  await delWhere(ctx.db, "login_fails", [["key", key]]).catch(() => {});
  await touch(ctx, u);
  return { ok: true, token: await newSession(ctx, u), user: pub(u) };
}
async function googleLogin(ctx: Ctx, req: any, env: any) {
  const cid = env.GOOGLE_CLIENT_ID;
  if (!cid) return { ok: false, error: "الدخول بحساب Google غير مفعّل بعد." };
  const r = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(req.idToken || ""));
  if (!r.ok) return { ok: false, error: "تعذّر التحقق من حساب Google." };
  const info: any = await r.json();
  if (info.aud !== cid || String(info.email_verified) !== "true") return { ok: false, error: "تعذّر التحقق من حساب Google." };
  const email = String(info.email).toLowerCase();
  const u = (await ctx.users()).find((x: any) => String(x.email).toLowerCase() === email);
  if (!u) return { ok: false, error: "حساب Google هذا (" + email + ") غير مسجّل في المنصة. اطلبي من معلمتك إضافته لحسابك." };
  if (!bool(u.active)) return { ok: false, error: "هذا الحساب موقوف. تواصلي مع معلمتك أو المشرفة." };
  await touch(ctx, u);
  return { ok: true, token: await newSession(ctx, u), user: pub(u) };
}
function uniqueCheck(users: any[], o: any, selfId?: string) {
  const un = normUser(o.username), ph = normPhone(o.phone), em = String(o.email || "").toLowerCase();
  for (const x of users) {
    if (x.id === selfId) continue;
    if (un && normUser(x.username) === un) throw new Error("اسم المستخدم «" + o.username + "» مستخدم لحساب آخر.");
    if (ph && phoneEq(x.phone, ph)) throw new Error("رقم الموبايل مستخدم لحساب آخر.");
    if (em && String(x.email).toLowerCase() === em) throw new Error("بريد Google مستخدم لحساب آخر.");
  }
}

function verseStatus(data: any, n: number) {
  const r = (data.verses || {})[n]; if (!r) return "new";
  if (r.flag || r.lastOk === false) return "review";
  const k = new Set(r.passes || []).size;
  if (k >= 2) return "master"; if (k >= 1) return "saved";
  if (r.reps || r.seen) return "doing"; return "new";
}
function summarize(data: any) {
  const S: any = { saved: 0, master: 0, review: 0, doing: 0, total: 0, rubs: [], quizzes: (data.quizzes || []).slice(0, 5), last: "" };
  RUBS.forEach((rb, i) => {
    let d = 0, m = 0, rv = 0, st = false;
    for (let n = rb[0]; n <= rb[1]; n++) {
      const x = verseStatus(data, n); S.total++;
      if (x !== "new") st = true;
      if (x === "saved" || x === "master") d++;
      if (x === "master") m++; if (x === "review") rv++; if (x === "doing") S.doing++;
    }
    S.saved += d; S.master += m; S.review += rv;
    if (st) S.rubs.push({ id: i + 1, done: d, master: m, review: rv, total: rb[1] - rb[0] + 1 });
  });
  for (const n of Object.keys(data.verses || {})) { const v = data.verses[n]; if (v.last && v.last > S.last) S.last = v.last; }
  for (const q of data.quizzes || []) if (q.date && q.date > S.last) S.last = q.date;
  return S;
}
async function fmtRec(ctx: Ctx, x: any) { return { id: x.id, date: day(x.date), from: +x.from, to: +x.to, kind: x.kind, note: x.note, by: await ctx.userName(x.by) }; }
async function fmtCert(ctx: Ctx, c: any) { return { id: c.id, no: c.no, date: day(c.date), title: c.title, reason: c.reason, by: await ctx.userName(c.by), student: await ctx.userName(c.userId) }; }
const fmtHw = (h: any) => ({ id: h.id, text: h.text, due: h.due ? day(h.due) : "", createdAt: h.createdAt });
async function fmtNote(ctx: Ctx, n: any) { return { id: n.id, date: n.date, note: n.note, grade: String(n.grade ?? ""), by: await ctx.userName(n.teacherId) }; }
async function mapAll(list: any[], fn: any) { const o = []; for (const x of list) o.push(await fn(x)); return o; }

async function studentReport(ctx: Ctx, u: any, from: any, to: any) {
  const R = rng({ from, to });
  const p = await ctx.progOf(u.id), data = p ? parseJson(p.data) : null, sum = p ? parseJson(p.summary) : null;
  const platNew: number[] = []; let quizzes: any[] = [], since = "";
  if (data) {
    for (const n of Object.keys(data.verses || {})) { const v = data.verses[n], f = v.first || (v.passes || [])[0]; if (f && (!since || f < since)) since = f; if (inRange(f, R)) platNew.push(+n); }
    quizzes = (data.quizzes || []).filter((q: any) => inRange(q.date, R));
  }
  const recs = await mapAll((await ctx.rows("records")).filter((x: any) => x.userId === u.id), (x: any) => fmtRec(ctx, x));
  const inR = recs.filter((x: any) => inRange(x.date, R));
  const setOf = (list: any[]) => { const s: any = {}; for (const x of list) for (let n = x.from; n <= x.to; n++) s[n] = 1; return s; };
  const tNew = setOf(inR.filter((x: any) => x.kind === "new")), allNew: any = { ...tNew };
  platNew.forEach((n) => allNew[n] = 1);
  const before = setOf(recs.filter((x: any) => x.kind === "before"));
  const rev = setOf(inR.filter((x: any) => x.kind === "review"));
  const attAll = await ctx.rows("attendance");
  const att = attAll.filter((a: any) => a.userId === u.id && inRange(day(a.date), R));
  const ac: any = { "حاضرة": 0, "متأخرة": 0, "غائبة": 0, "معتذرة": 0 };
  att.forEach((a: any) => { if (ac[a.status] !== undefined) ac[a.status]++; });
  const notes = await mapAll((await ctx.rows("notes")).filter((n: any) => n.userId === u.id && inRange(dayOf(n.date), R)), (n: any) => fmtNote(ctx, n));
  const hwAll = (await ctx.rows("homework")).filter((h: any) => h.groupId === u.groupId);
  const hwk = hwAll.filter((h: any) => inRange(dayOf(h.createdAt), R)).map(fmtHw);
  const g = (await ctx.groupsAll()).find((x: any) => x.id === u.groupId);
  const gDays = new Set(attAll.filter((a: any) => a.groupId === u.groupId && day(a.date) <= R.to).map((a: any) => day(a.date)));
  const allHw = hwAll.filter((h: any) => dayOf(h.createdAt) <= R.to).map(fmtHw);
  const qOk = quizzes.reduce((s, q) => s + (+q.ok || 0), 0), qT = quizzes.reduce((s, q) => s + (+q.total || 0), 0);
  return {
    user: { id: u.id, name: u.name, phone: u.phone ? String(u.phone).replace(/^'/, "") : "" },
    group: g ? g.name : "", from: R.from, to: R.to,
    newVerses: Object.keys(allNew).length, newPlatform: platNew.length, newTeacher: Object.keys(tNew).length,
    reviewVerses: Object.keys(rev).length, beforeVerses: Object.keys(before).length, records: inR,
    now: sum ? { saved: sum.saved, master: sum.master, review: sum.review } : null,
    quizzes: { count: quizzes.length, ok: qOk, total: qT, list: quizzes.slice(0, 10) },
    attendance: { days: att.length, counts: ac, pct: att.length ? Math.round((ac["حاضرة"] + ac["متأخرة"]) / att.length * 100) : null },
    notes, homework: hwk, sessionNo: gDays.size,
    lastHomework: allHw.length ? allHw[allHw.length - 1] : null,
    trackingSince: recs.map((x: any) => x.date).concat(since ? [since] : []).sort()[0] || "",
  };
}

const API: any = {
  me: async (ctx: Ctx) => ({ ok: true, user: pub(ctx.me) }),
  touch: async (ctx: Ctx) => { const last = ctx.me.lastLogin ? new Date(ctx.me.lastLogin).getTime() : 0; if (Date.now() - last > 3600e3) await touch(ctx, ctx.me); return { ok: true }; },
  logout: async (ctx: Ctx) => { await delWhere(ctx.db, "sessions", [["token", ctx.me.token]]); return { ok: true }; },
  changePassword: async (ctx: Ctx, r: any) => {
    if (!bool(ctx.me.mustChange)) need(await hashPw(String(r.old || ""), ctx.me.salt) === ctx.me.hash, "كلمة المرور الحالية غير صحيحة.");
    const salt = crypto.randomUUID();
    await upd(ctx.db, "users", { salt, hash: await hashPw(validPw(r.password), salt), mustChange: false }, "id", ctx.me.id);
    await ctx.log("تغيير كلمة المرور", ctx.me.name); return { ok: true };
  },
  loadProgress: async (ctx: Ctx) => { const p = await ctx.progOf(ctx.me.id); return { ok: true, data: p ? parseJson(p.data) : null, updatedAt: p ? p.updatedAt : null }; },
  saveProgress: async (ctx: Ctx, r: any) => {
    const data = r.data || {}, sum = r.summary || {};
    if (JSON.stringify(data).length > 225000) throw new Error("حجم بيانات التقدم كبير جدًا.");
    const p = await ctx.progOf(ctx.me.id);
    if (p && data._t) { const old = parseJson(p.data); if (old && +old._t > +data._t) return { ok: true, stale: true, data: old }; }
    await upsert(ctx.db, "progress", { userId: ctx.me.id, data, summary: sum, updatedAt: now() });
    return { ok: true };
  },
  myHalaqa: async (ctx: Ctx) => {
    const me = ctx.me, g = (await ctx.groupsAll()).find((x: any) => x.id === me.groupId);
    const t = g && await ctx.userById(g.teacherId);
    return { ok: true, group: g ? { id: g.id, name: g.name, teacher: t ? t.name : "" } : null,
      homework: g ? (await ctx.rows("homework")).filter((h: any) => h.groupId === g.id).map(fmtHw).reverse() : [],
      notes: (await mapAll((await ctx.rows("notes")).filter((n: any) => n.userId === me.id), (n: any) => fmtNote(ctx, n))).reverse(),
      attendance: (await ctx.rows("attendance")).filter((a: any) => a.userId === me.id).map((a: any) => ({ date: day(a.date), status: a.status })),
      certificates: (await mapAll((await ctx.rows("certificates")).filter((c: any) => c.userId === me.id), (c: any) => fmtCert(ctx, c))).reverse() };
  },
  myReport: async (ctx: Ctx, r: any) => ({ ok: true, report: await studentReport(ctx, ctx.me, r.from, r.to) }),
  groups: async (ctx: Ctx) => {
    need(ctx.me.role !== "student");
    const users = await ctx.users();
    const g = (await ctx.myGroups()).map((x: any) => { const t = users.find((u: any) => u.id === x.teacherId);
      return { id: x.id, name: x.name, teacherId: x.teacherId, teacher: t ? t.name : "", active: bool(x.active), count: users.filter((u: any) => u.role === "student" && u.groupId === x.id && bool(u.active)).length }; });
    return { ok: true, groups: g, teachers: isAdmin(ctx.me) ? users.filter((u: any) => u.role === "teacher" || u.role === "admin").map(pub) : [pub(ctx.me)] };
  },
  group: async (ctx: Ctx, r: any) => {
    need(ctx.me.role !== "student" && await ctx.canGroup(r.groupId));
    const prog = await ctx.progSummaries();
    const st = (await ctx.users()).filter((u: any) => u.role === "student" && u.groupId === r.groupId).map((u: any) => {
      const o: any = pub(u), p = prog[u.id]; o.summary = p ? parseJson(p.summary) : null; o.activeAt = p ? p.updatedAt : ""; return o; });
    const att = (await ctx.rows("attendance")).filter((a: any) => a.groupId === r.groupId).map((a: any) => ({ date: day(a.date), userId: a.userId, status: a.status }));
    return { ok: true, students: st, homework: (await ctx.rows("homework")).filter((h: any) => h.groupId === r.groupId).map(fmtHw).reverse(), attendance: att };
  },
  student: async (ctx: Ctx, r: any) => {
    const u = await ctx.userById(r.id); need(await ctx.canUser(u));
    const p = await ctx.progOf(u.id), o: any = pub(u);
    o.summary = p ? parseJson(p.summary) : null; o.activeAt = p ? p.updatedAt : "";
    return { ok: true, user: o,
      notes: (await mapAll((await ctx.rows("notes")).filter((n: any) => n.userId === u.id), (n: any) => fmtNote(ctx, n))).reverse(),
      records: (await mapAll((await ctx.rows("records")).filter((x: any) => x.userId === u.id), (x: any) => fmtRec(ctx, x))).sort((a: any, b: any) => a.date < b.date ? 1 : -1),
      certificates: (await mapAll((await ctx.rows("certificates")).filter((c: any) => c.userId === u.id), (c: any) => fmtCert(ctx, c))).reverse(),
      attendance: (await ctx.rows("attendance")).filter((a: any) => a.userId === u.id).map((a: any) => ({ date: day(a.date), status: a.status })) };
  },
  users: async (ctx: Ctx) => {
    need(isAdmin(ctx.me)); const prog = await ctx.progSummaries();
    return { ok: true, users: (await ctx.users()).map((u: any) => { const o: any = pub(u), p = prog[u.id]; o.summary = p ? parseJson(p.summary) : null; o.activeAt = p ? p.updatedAt : ""; return o; }) };
  },
  createUser: async (ctx: Ctx, r: any) => {
    const role = r.role || "student";
    need(isAdmin(ctx.me) || (ctx.me.role === "teacher" && role === "student"));
    need(["admin", "teacher", "student"].includes(role), "نوع الحساب غير صحيح.");
    const o = { name: txt(r.name, 80), username: normUser(txt(r.username, 40)), phone: normPhone(r.phone), email: txt(r.email, 120).toLowerCase() };
    need(o.name, "اكتبي الاسم."); need(o.username || o.phone, "لازم رقم موبايل أو اسم مستخدم للدخول.");
    if (o.username) need(/^[a-z0-9._\-]{3,40}$/.test(o.username), "اسم المستخدم بالحروف الإنجليزية أو الأرقام فقط (٣ على الأقل).");
    if (o.phone) need(o.phone.length >= 7 && o.phone.length <= 15, "رقم الموبايل غير صحيح.");
    uniqueCheck(await ctx.users(), o);
    const gid = role === "student" ? String(r.groupId || "") : "";
    if (role === "student") need(gid && await ctx.canGroup(gid), "اختاري حلقة الطالبة.");
    const salt = crypto.randomUUID();
    const u: any = { id: uid("u"), role, name: o.name, username: o.username, phone: o.phone, email: o.email, groupId: gid, active: true, salt, hash: await hashPw(validPw(r.password), salt), mustChange: role !== "student" && !!r.mustChange, createdBy: ctx.me.id, createdAt: now(), lastLogin: null };
    await ins(ctx.db, "users", u);
    await ctx.log("إنشاء حساب " + (ROLE_AR[role] || role), u.name, gid ? "الحلقة: " + await ctx.groupName(gid) : "");
    return { ok: true, user: pub(u) };
  },
  updateUser: async (ctx: Ctx, r: any) => {
    const users = await ctx.users(), u = users.find((x: any) => x.id === r.id);
    need(await ctx.canUser(u)); const ch: string[] = [], patch: any = {};
    if (r.name !== undefined) { const n = txt(r.name, 80); need(n, "اكتبي الاسم."); if (n !== u.name) { ch.push("الاسم"); patch.name = n; } }
    const o = { username: r.username !== undefined ? normUser(txt(r.username, 40)) : normUser(u.username), phone: r.phone !== undefined ? normPhone(r.phone) : normPhone(u.phone), email: r.email !== undefined ? txt(r.email, 120).toLowerCase() : String(u.email).toLowerCase() };
    need(o.username || o.phone, "لازم رقم موبايل أو اسم مستخدم للدخول.");
    if (o.username) need(/^[a-z0-9._\-]{3,40}$/.test(o.username), "اسم المستخدم بالحروف الإنجليزية أو الأرقام فقط (٣ على الأقل).");
    uniqueCheck(users, o, u.id);
    if (o.username !== normUser(u.username)) ch.push("اسم المستخدم");
    if (o.phone !== normPhone(u.phone)) ch.push("رقم الموبايل");
    if (o.email !== String(u.email).toLowerCase()) ch.push("بريد Google");
    Object.assign(patch, o);
    if (r.groupId !== undefined && r.groupId !== u.groupId && u.role === "student") {
      need(await ctx.canGroup(r.groupId), "لا يمكنكِ النقل لهذه الحلقة.");
      ch.push("النقل من «" + await ctx.groupName(u.groupId) + "» إلى «" + await ctx.groupName(r.groupId) + "»"); patch.groupId = r.groupId;
    }
    if (r.active !== undefined && bool(r.active) !== bool(u.active)) { need(u.id !== ctx.me.id, "لا يمكنكِ إيقاف حسابك."); patch.active = bool(r.active); ch.push(patch.active ? "تفعيل الحساب" : "إيقاف الحساب"); }
    if (r.role !== undefined && r.role !== u.role) {
      need(isAdmin(ctx.me) && u.id !== ctx.me.id && ["admin", "teacher"].includes(r.role) && u.role !== "student");
      ch.push("الدور: " + ROLE_AR[r.role]); patch.role = r.role;
    }
    await upd(ctx.db, "users", patch, "id", u.id);
    if (ch.length) await ctx.log("تعديل حساب", patch.name || u.name, ch.join("، "));
    return { ok: true, user: pub({ ...u, ...patch }) };
  },
  resetPassword: async (ctx: Ctx, r: any) => {
    const u = await ctx.userById(r.id); need(await ctx.canUser(u));
    const salt = crypto.randomUUID();
    await upd(ctx.db, "users", { salt, hash: await hashPw(validPw(r.password), salt), mustChange: false }, "id", u.id);
    await delWhere(ctx.db, "sessions", [["userId", u.id]]);
    await ctx.log("تغيير كلمة مرور", u.name); return { ok: true };
  },
  createGroup: async (ctx: Ctx, r: any) => {
    need(isAdmin(ctx.me)); const name = txt(r.name, 80); need(name, "اكتبي اسم الحلقة.");
    const t = (await ctx.users()).find((u: any) => u.id === r.teacherId && (u.role === "teacher" || u.role === "admin"));
    need(t, "اختاري معلمة الحلقة.");
    const g = { id: uid("g"), name, teacherId: t.id, active: true, createdAt: now() };
    await ins(ctx.db, "groups", g); await ctx.log("إنشاء حلقة", name, "المعلمة: " + t.name);
    return { ok: true, group: g };
  },
  updateGroup: async (ctx: Ctx, r: any) => {
    need(isAdmin(ctx.me));
    const g = (await ctx.groupsAll()).find((x: any) => x.id === r.id); need(g, "الحلقة غير موجودة.");
    const ch: string[] = [], patch: any = {};
    if (r.name !== undefined) { const n = txt(r.name, 80); need(n, "اكتبي اسم الحلقة."); if (n !== g.name) { ch.push("الاسم: " + n); patch.name = n; } }
    if (r.teacherId !== undefined && r.teacherId !== g.teacherId) {
      const t = (await ctx.users()).find((u: any) => u.id === r.teacherId && (u.role === "teacher" || u.role === "admin")); need(t, "اختاري معلمة الحلقة.");
      ch.push("المعلمة: " + t.name); patch.teacherId = t.id;
    }
    if (r.active !== undefined && bool(r.active) !== bool(g.active)) { patch.active = bool(r.active); ch.push(patch.active ? "تفعيل" : "إيقاف"); }
    await upd(ctx.db, "groups", patch, "id", g.id);
    if (ch.length) await ctx.log("تعديل حلقة", patch.name || g.name, ch.join("، "));
    return { ok: true };
  },
  setAttendance: async (ctx: Ctx, r: any) => {
    need(ctx.me.role !== "student" && await ctx.canGroup(r.groupId));
    const date = String(r.date || "").slice(0, 10); need(/^\d{4}-\d{2}-\d{2}$/.test(date), "اختاري التاريخ.");
    const marks = r.marks || {}, ok: any = { "حاضرة": 1, "غائبة": 1, "معتذرة": 1, "متأخرة": 1 };
    const students = (await ctx.users()).filter((u: any) => u.role === "student" && u.groupId === r.groupId).map((u: any) => u.id);
    const old = (await ctx.rows("attendance")).filter((a: any) => a.groupId === r.groupId && day(a.date) === date);
    await delWhere(ctx.db, "attendance", [["groupId", r.groupId], ["date", date]]);
    let n = 0;
    for (const id of Object.keys(marks)) {
      if (!students.includes(id) || !ok[marks[id]]) continue;
      await ins(ctx.db, "attendance", { groupId: r.groupId, date, userId: id, status: marks[id], by: ctx.me.id, at: now() }); n++;
    }
    await ctx.log(old.length ? "تعديل الحضور" : "تسجيل الحضور", await ctx.groupName(r.groupId), date + " · " + n + " طالبة");
    return { ok: true };
  },
  addHomework: async (ctx: Ctx, r: any) => {
    need(ctx.me.role !== "student" && await ctx.canGroup(r.groupId));
    const t = txt(r.text, 500); need(t, "اكتبي الواجب.");
    await ins(ctx.db, "homework", { id: uid("h"), groupId: r.groupId, text: t, due: r.due ? String(r.due).slice(0, 10) : null, by: ctx.me.id, createdAt: now() });
    await ctx.log("إضافة واجب", await ctx.groupName(r.groupId), t.slice(0, 80)); return { ok: true };
  },
  deleteHomework: async (ctx: Ctx, r: any) => {
    const h = (await ctx.rows("homework")).find((x: any) => x.id === r.id); need(h && await ctx.canGroup(h.groupId));
    await delWhere(ctx.db, "homework", [["id", h.id]]);
    await ctx.log("حذف واجب", await ctx.groupName(h.groupId), String(h.text).slice(0, 80)); return { ok: true };
  },
  addNote: async (ctx: Ctx, r: any) => {
    const u = await ctx.userById(r.userId); need(await ctx.canUser(u));
    const t = txt(r.note, 600), g = txt(r.grade, 20); need(t || g, "اكتبي الملاحظة أو الدرجة.");
    await ins(ctx.db, "notes", { id: uid("n"), userId: u.id, teacherId: ctx.me.id, date: now(), note: t, grade: g });
    await ctx.log("ملاحظة/درجة لطالبة", u.name, (g ? "الدرجة: " + g + " · " : "") + t.slice(0, 80)); return { ok: true };
  },
  deleteNote: async (ctx: Ctx, r: any) => {
    const n = (await ctx.rows("notes")).find((x: any) => x.id === r.id); need(n);
    const u = await ctx.userById(n.userId); need(await ctx.canUser(u));
    await delWhere(ctx.db, "notes", [["id", n.id]]);
    await ctx.log("حذف ملاحظة", u ? u.name : ""); return { ok: true };
  },
  addRecord: async (ctx: Ctx, r: any) => {
    const u = await ctx.userById(r.userId); need(await ctx.canUser(u));
    const f = +r.from, t = +r.to, kind = String(r.kind || "");
    need(KIND_AR[kind], "اختاري نوع التسجيل.");
    need(f >= 1 && t <= 286 && f <= t && Number.isInteger(f) && Number.isInteger(t), "أرقام الآيات من ١ إلى ٢٨٦، و«من» أصغر من «إلى» أو تساويها.");
    const date = String(r.date || "").slice(0, 10); need(/^\d{4}-\d{2}-\d{2}$/.test(date), "اختاري التاريخ.");
    await ins(ctx.db, "records", { id: uid("r"), userId: u.id, date, from: f, to: t, kind, note: txt(r.note, 300), by: ctx.me.id, at: now() });
    await ctx.log("تسجيل تسميع", u.name, KIND_AR[kind] + ": الآيات " + f + "–" + t + " · " + date); return { ok: true };
  },
  deleteRecord: async (ctx: Ctx, r: any) => {
    const x = (await ctx.rows("records")).find((y: any) => y.id === r.id); need(x);
    const u = await ctx.userById(x.userId); need(await ctx.canUser(u));
    await delWhere(ctx.db, "records", [["id", x.id]]);
    await ctx.log("حذف تسجيل تسميع", u ? u.name : "", KIND_AR[x.kind] + ": الآيات " + x.from + "–" + x.to); return { ok: true };
  },
  report: async (ctx: Ctx, r: any) => { const u = await ctx.userById(r.userId); need(await ctx.canUser(u)); return { ok: true, report: await studentReport(ctx, u, r.from, r.to) }; },
  groupReport: async (ctx: Ctx, r: any) => {
    need(ctx.me.role !== "student" && await ctx.canGroup(r.groupId));
    const g = (await ctx.groupsAll()).find((x: any) => x.id === r.groupId);
    const st = (await ctx.users()).filter((u: any) => u.role === "student" && u.groupId === r.groupId && bool(u.active));
    const t = await ctx.userById(g.teacherId), R = rng(r);
    return { ok: true, group: { id: g.id, name: g.name, teacher: t ? t.name : "" }, from: R.from, to: R.to,
      homework: (await ctx.rows("homework")).filter((h: any) => h.groupId === g.id && inRange(dayOf(h.createdAt), R)).map(fmtHw),
      students: await mapAll(st, (u: any) => studentReport(ctx, u, r.from, r.to)) };
  },
  dash: async (ctx: Ctx) => {
    need(ctx.me.role !== "student");
    const users = await ctx.users(), td = dayOf(now()), prog = await ctx.progSummaries();
    const att = await ctx.rows("attendance"), hwk = await ctx.rows("homework");
    const gs = (await ctx.myGroups()).filter((g: any) => bool(g.active));
    const ids: any = {}; gs.forEach((g: any) => ids[g.id] = 1);
    const groups = gs.map((g: any) => {
      const t = users.find((u: any) => u.id === g.teacherId); let last = "";
      att.forEach((a: any) => { if (a.groupId === g.id) { const d = day(a.date); if (d > last) last = d; } });
      const h = hwk.filter((x: any) => x.groupId === g.id).map(fmtHw);
      return { id: g.id, name: g.name, teacher: t ? t.name : "", count: users.filter((u: any) => u.role === "student" && u.groupId === g.id && bool(u.active)).length, lastAtt: last, todayAtt: last === td, lastHw: h.length ? h[h.length - 1] : null };
    });
    const students = users.filter((u: any) => u.role === "student" && bool(u.active) && ids[u.groupId]).map((u: any) => {
      const p = prog[u.id], sm = p ? parseJson(p.summary) : null;
      return { id: u.id, name: u.name, groupId: u.groupId, phone: u.phone ? String(u.phone).replace(/^'/, "") : "", lastLogin: u.lastLogin, activeAt: p ? p.updatedAt : "", saved: sm ? sm.saved : 0, review: sm ? sm.review : 0 };
    });
    const out: any = { ok: true, today: td, groups, students };
    if (isAdmin(ctx.me)) out.staff = users.filter((u: any) => u.role !== "student").map((u: any) => ({ id: u.id, name: u.name, role: u.role, active: bool(u.active), lastLogin: u.lastLogin }));
    return out;
  },
  certs: async (ctx: Ctx) => {
    need(ctx.me.role !== "student");
    const users = await ctx.users(), byId: any = {}; users.forEach((u: any) => byId[u.id] = u);
    const visible = [];
    for (const c of await ctx.rows("certificates")) if (await ctx.canUser(byId[c.userId])) visible.push(c);
    const list = (await mapAll(visible, async (c: any) => { const o: any = await fmtCert(ctx, c); o.userId = c.userId; o.groupId = byId[c.userId] ? byId[c.userId].groupId : ""; return o; })).reverse();
    return { ok: true, certificates: list, groups: (await ctx.myGroups()).map((g: any) => ({ id: g.id, name: g.name })) };
  },
  allReport: async (ctx: Ctx, r: any) => {
    need(isAdmin(ctx.me)); const R = rng(r), users = await ctx.users();
    const groups = [];
    for (const g of (await ctx.groupsAll()).filter((g: any) => bool(g.active))) {
      const t = users.find((u: any) => u.id === g.teacherId);
      const S = await mapAll(users.filter((u: any) => u.role === "student" && u.groupId === g.id && bool(u.active)), (u: any) => studentReport(ctx, u, R.from, R.to));
      let ad = 0, ap = 0; S.forEach((x: any) => { ad += x.attendance.days; ap += x.attendance.counts["حاضرة"] + x.attendance.counts["متأخرة"]; });
      groups.push({ id: g.id, name: g.name, teacher: t ? t.name : "", students: S.length,
        newVerses: S.reduce((n: number, x: any) => n + x.newVerses, 0), reviewVerses: S.reduce((n: number, x: any) => n + x.reviewVerses, 0),
        quizzes: S.reduce((n: number, x: any) => n + x.quizzes.count, 0), attDays: ad, attPct: ad ? Math.round(ap / ad * 100) : null });
    }
    return { ok: true, from: R.from, to: R.to, groups };
  },
  addCert: async (ctx: Ctx, r: any) => {
    const u = await ctx.userById(r.userId); need(await ctx.canUser(u));
    const title = txt(r.title, 120), reason = txt(r.reason, 400);
    need(reason || title, "اكتبي سبب الشهادة.");
    const date = String(r.date || "").slice(0, 10); need(/^\d{4}-\d{2}-\d{2}$/.test(date), "اختاري التاريخ.");
    const y = date.slice(0, 4);
    const n = (await ctx.rows("certificates")).filter((c: any) => String(c.no).startsWith("AB-" + y + "-")).length + 1;
    const c = { id: uid("c"), no: "AB-" + y + "-" + String(n).padStart(4, "0"), userId: u.id, date, title, reason, by: ctx.me.id, at: now() };
    await ins(ctx.db, "certificates", c);
    await ctx.log("منح شهادة", u.name, c.no + " · " + (title || reason).slice(0, 80));
    return { ok: true, certificate: await fmtCert(ctx, c) };
  },
  deleteCert: async (ctx: Ctx, r: any) => {
    const c = (await ctx.rows("certificates")).find((x: any) => x.id === r.id); need(c);
    const u = await ctx.userById(c.userId); need(await ctx.canUser(u));
    await delWhere(ctx.db, "certificates", [["id", c.id]]);
    await ctx.log("حذف شهادة", u ? u.name : "", c.no + " · " + c.title); return { ok: true };
  },
  resetVerse: async (ctx: Ctx, r: any) => {
    const u = await ctx.userById(r.userId); need(await ctx.canUser(u));
    const n = +r.verse; need(n >= 1 && n <= 286 && Number.isInteger(n), "رقم الآية من ١ إلى ٢٨٦.");
    const p = await ctx.progOf(u.id), data = p ? parseJson(p.data) : null;
    if (!p || !data || !data.verses || !data.verses[n]) return { ok: true, changed: false };
    delete data.verses[n]; data._t = Date.now();
    await upsert(ctx.db, "progress", { userId: u.id, data, summary: summarize(data), updatedAt: now() });
    await ctx.log("إعادة ضبط حالة آية", u.name, "الآية " + n);
    return { ok: true, changed: true };
  },
  audit: async (ctx: Ctx, r: any) => {
    need(isAdmin(ctx.me));
    const { data, error } = await ctx.db.from("audit").select("*").order("id", { ascending: false }).limit(Math.min(+r.limit || 300, 1000));
    if (error) throw new Error(error.message || String(error));
    return { ok: true, items: (data || []).map((x: any) => ({ at: x.at, actor: x.actorName, action: x.action, target: x.target, details: x.details })) };
  },
};

// Daily backup (supabase/scripts/daily-backup.gs). Read-only, guarded by its own secret
// BACKUP_KEY instead of a user session; disabled while the secret is missing or short.
// Sessions and login_fails are left out: they are temporary, and session tokens are live credentials.
const BACKUP_TABLES = ["users", "groups", "progress", "attendance", "homework", "notes", "records", "certificates", "audit"];
async function backupTable(ctx: Ctx, r: any, env: any) {
  const key = String(env.BACKUP_KEY || "");
  // Hash both sides so the comparison time says nothing about the key
  if (key.length < 32 || await sha256(String(r.key || "")) !== await sha256(key)) return { ok: false, error: "طلب غير معروف" };
  if (!r.table) return { ok: true, version: VERSION, tables: BACKUP_TABLES };
  need(BACKUP_TABLES.includes(r.table), "جدول غير معروف.");
  // One page per request keeps each response small; progress rows can reach 225 KB each
  const from = Math.max(0, Math.floor(+r.from || 0)), size = r.table === "progress" ? 50 : PAGE;
  let q = ctx.db.from(r.table).select("*", { count: "exact" });
  for (const c of ORDER[r.table]) q = q.order(c, { ascending: true });
  const { data, error, count } = await q.range(from, from + size - 1);
  if (error) throw new Error(error.message || String(error));
  return { ok: true, rows: data || [], total: count ?? 0 };
}

export async function handleRequest(req: any, db: any, env: any = {}) {
  const ctx = new Ctx(db);
  try {
    const a = String(req?.action || "");
    if (a === "login") return await login(ctx, req);
    if (a === "google") return await googleLogin(ctx, req, env);
    if (a === "backup") return await backupTable(ctx, req, env);
    if (!API[a]) return { ok: false, error: "طلب غير معروف" };
    ctx.me = await auth(ctx, req.token);
    if (!ctx.me) return { ok: false, code: "auth", error: "انتهت الجلسة، سجّلي الدخول مرة أخرى." };
    return await API[a](ctx, req);
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err) };
  }
}
export { hashPw, summarize, VERSION };

// Deno entry (Supabase Edge Functions). Guarded so Node tests can import.
declare const Deno: any;
if (typeof Deno !== "undefined" && Deno?.serve) {
  Deno.serve(async (request: Request) => {
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
    if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
    if (request.method === "GET") return new Response(JSON.stringify({ ok: true, app: "ahl-albaqarah", version: VERSION }), { headers: cors });
    const { createClient } = await import("jsr:@supabase/supabase-js@2");
    const db = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
    let req: any = {}; try { req = await request.json(); } catch {}
    return new Response(JSON.stringify(await handleRequest(req, db, { GOOGLE_CLIENT_ID: Deno.env.get("GOOGLE_CLIENT_ID"), BACKUP_KEY: Deno.env.get("BACKUP_KEY") })), { headers: cors });
  });
}
