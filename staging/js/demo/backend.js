/* ملف مُولَّد تلقائيًا من backend/Code.gs — لا تعدّليه هنا */
window.GAS_BACKEND = function (env) {
  var SpreadsheetApp = env.SpreadsheetApp, Utilities = env.Utilities, CacheService = env.CacheService, LockService = env.LockService,
      PropertiesService = env.PropertiesService, UrlFetchApp = env.UrlFetchApp, ContentService = env.ContentService, Logger = env.Logger;
/* ============================================================
   رحلة أهل البقرة — خادم الحسابات (Google Apps Script)
   البيانات كلها في جدول Google Sheets المرتبط بهذا السكربت.
   لا يحتوي هذا الملف على أي كلمة مرور أو مفتاح سري.
   الإعداد لمرة واحدة: شغّلي الدالة setup من المحرر (انظري دليل الإعداد).
   ============================================================ */

var VERSION = '1.7';

/* أوراق الجدول وأعمدتها (الصف الأول عناوين) */
var SHEETS = {
  Users: ['id', 'role', 'name', 'username', 'phone', 'email', 'groupId', 'active', 'salt', 'hash', 'mustChange', 'createdBy', 'createdAt', 'lastLogin'],
  Groups: ['id', 'name', 'teacherId', 'active', 'createdAt'],
  Sessions: ['token', 'userId', 'expires'],
  Progress: ['userId', 'data', 'summary', 'updatedAt', 'data2', 'data3', 'data4', 'data5'],
  Attendance: ['groupId', 'date', 'userId', 'status', 'by', 'at'],
  Homework: ['id', 'groupId', 'text', 'due', 'by', 'createdAt'],
  Notes: ['id', 'userId', 'teacherId', 'date', 'note', 'grade'],
  Records: ['id', 'userId', 'date', 'from', 'to', 'kind', 'note', 'by', 'at'],
  Certificates: ['id', 'no', 'userId', 'date', 'title', 'reason', 'by', 'at'],
  Audit: ['at', 'actorId', 'actorName', 'action', 'target', 'details']
};
var ROLE_AR = { admin: 'مشرفة', teacher: 'معلمة', student: 'طالبة' };
var SESSION_DAYS = 60;

/* ---------- نقطة الدخول للموقع ---------- */
function doPost(e) {
  var req = {};
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) {}
  return ContentService.createTextOutput(JSON.stringify(handle(req))).setMimeType(ContentService.MimeType.JSON);
}
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'ahl-albaqarah-staging', version: VERSION })).setMimeType(ContentService.MimeType.JSON);
}

function handle(req) {
  MEMO = {}; SHC = {}; IDX = null;
  try {
    var a = String(req.action || '');
    if (a === 'login') return login(req);
    if (a === 'google') return googleLogin(req);
    var fn = API[a];
    if (!fn) return { ok: false, error: 'طلب غير معروف' };
    /* طلبات الكتابة: القفل قبل قراءة أي بيانات حتى لا يكتب طلبان فوق بعض */
    var lock = WRITES[a] ? LockService.getScriptLock() : null;
    if (lock) lock.waitLock(20000);
    try {
      var me = auth(req.token);
      if (!me) return { ok: false, code: 'auth', error: 'انتهت الجلسة، سجّلي الدخول مرة أخرى.' };
      return fn(me, req);
    } finally { if (lock) lock.releaseLock(); }
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
}

/* ---------- أدوات الجدول ---------- */
function ss() { return SpreadsheetApp.getActive(); }
var SHC = {}; /* كل ورقة تُفتح مرة واحدة في الطلب */
function sh(name) {
  if (SHC[name]) return SHC[name];
  var s = SHC[name] = ss().getSheetByName(name);
  if (!s) { s = SHC[name] = ss().insertSheet(name); s.appendRow(SHEETS[name]); s.setFrozenRows(1); }
  return s;
}
/* ذاكرة مؤقتة داخل الطلب الواحد: كل ورقة تُقرأ مرة واحدة فقط */
var MEMO = {};
var CHUNK = 45000; /* حد الخلية في Google Sheets ٥٠٬٠٠٠ حرف */
function rows(name) {
  if (MEMO[name]) return MEMO[name];
  var v = sh(name).getDataRange().getValues(), h = SHEETS[name], out = [];
  for (var i = 1; i < v.length; i++) {
    if (v[i].join('') === '') continue;
    var o = { _r: i + 1 };
    for (var j = 0; j < h.length; j++) o[h[j]] = v[i][j] === undefined ? '' : v[i][j];
    out.push(o);
  }
  MEMO[name] = out;
  return out;
}
/* سرعة: ورقة التقدم فيها بيانات كل الطالبات (حتى ٢٢٥ ألف حرف لكل طالبة)،
   فلا نقرؤها كلها إلا عند الحاجة الفعلية. */
function progOf(id) { /* صف طالبة واحدة فقط */
  MEMO.progRows = MEMO.progRows || {};
  if (MEMO.progRows[id]) return MEMO.progRows[id];
  if (MEMO.Progress) return MEMO.Progress.filter(function (x) { return x.userId === id; })[0];
  var s = sh('Progress'), n = s.getLastRow(); if (n < 2 || !id) return undefined;
  var c = s.getRange(2, 1, n - 1, 1).createTextFinder(String(id)).matchEntireCell(true).findNext();
  if (!c) return undefined;
  var v = s.getRange(c.getRow(), 1, 1, SHEETS.Progress.length).getValues()[0], o = { _r: c.getRow() };
  SHEETS.Progress.forEach(function (k, j) { o[k] = v[j] === undefined ? '' : v[j]; });
  if (o.userId === id) { MEMO.progRows[id] = o; return o; }
  return undefined;
}
function progSummaries() { /* الملخص وآخر نشاط فقط، بدون عمود البيانات الكبير */
  var out = {};
  if (MEMO.Progress) { MEMO.Progress.forEach(function (p) { out[p.userId] = p; }); return out; }
  var s = sh('Progress'), n = s.getLastRow(); if (n < 2) return out;
  var ids = s.getRange(2, 1, n - 1, 1).getValues(), sd = s.getRange(2, 3, n - 1, 2).getValues();
  for (var i = 0; i < ids.length; i++) if (ids[i][0]) out[ids[i][0]] = { userId: ids[i][0], summary: sd[i][0], updatedAt: sd[i][1] };
  return out;
}
function add(name, o) { delete MEMO[name]; sh(name).appendRow(SHEETS[name].map(function (k) { return o[k] === undefined ? '' : o[k]; })); }
function put(name, o) { delete MEMO[name]; sh(name).getRange(o._r, 1, 1, SHEETS[name].length).setValues([SHEETS[name].map(function (k) { return o[k] === undefined ? '' : o[k]; })]); }
function del(name, r) { delete MEMO[name]; sh(name).deleteRow(r); }
function now() { return new Date().toISOString(); }
function uid(p) { return p + Utilities.getUuid().replace(/-/g, '').slice(0, 10); }
function bool(v) { return v === true || v === 'TRUE' || v === 'true' || v === 1; }
function txt(v, max) { return String(v === undefined || v === null ? '' : v).replace(/^[=+\-@]/, "'$&").trim().slice(0, max || 200); }

/* ---------- كلمات المرور ---------- */
function hex(bytes) { return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function hashPw(pw, salt) {
  var h = salt + '|' + pw;
  for (var i = 0; i < 300; i++) h = hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + '|' + salt, Utilities.Charset.UTF_8));
  return h;
}
function digits(s) { return String(s || '').replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); }); }
function normPhone(p) { p = digits(p).replace(/[^\d]/g, ''); return p.replace(/^00/, ''); }
function phoneEq(a, b) {
  a = normPhone(a); b = normPhone(b);
  if (a.length < 7 || b.length < 7) return false;
  return a.length >= b.length ? a.slice(-b.length) === b : b.slice(-a.length) === a;
}
function normUser(u) { return digits(u).trim().toLowerCase(); }

/* ---------- الجلسات ---------- */
function newSession(u) {
  var token = Utilities.getUuid() + Utilities.getUuid();
  var exp = Date.now() + SESSION_DAYS * 864e5;
  add('Sessions', { token: token, userId: u.id, expires: exp });
  CacheService.getScriptCache().put('s_' + token, u.id, 21600);
  return token;
}
function auth(token) {
  if (!token) return null;
  var c = CacheService.getScriptCache(), id = c.get('s_' + token);
  if (!id) {
    var s = rows('Sessions').filter(function (x) { return x.token === token; })[0];
    if (!s || +s.expires < Date.now()) return null;
    id = s.userId; c.put('s_' + token, id, 21600);
  }
  var u = rows('Users').filter(function (x) { return x.id === id; })[0];
  if (!u || !bool(u.active)) return null;
  u.token = token;
  return u;
}
function pub(u) {
  return { id: u.id, role: u.role, name: u.name, username: u.username, phone: u.phone ? String(u.phone).replace(/^'/, '') : '', email: u.email, groupId: u.groupId, active: bool(u.active), mustChange: bool(u.mustChange), lastLogin: u.lastLogin, createdAt: u.createdAt };
}
/* تحديث «آخر دخول» في خليته فقط (لا يكتب فوق باقي بيانات الحساب) */
function touch(u) {
  u.lastLogin = now();
  sh('Users').getRange(u._r, SHEETS.Users.indexOf('lastLogin') + 1).setValue(u.lastLogin);
  delete MEMO.Users;
}

/* ---------- الدخول ---------- */
function login(req) {
  var key = normUser(req.login), pw = String(req.password || '');
  if (!key || !pw) return { ok: false, error: 'اكتبي رقم الموبايل أو اسم المستخدم وكلمة المرور.' };
  var c = CacheService.getScriptCache(), fk = 'f_' + key, fails = +(c.get(fk) || 0);
  if (fails >= 8) return { ok: false, error: 'محاولات كثيرة خاطئة. انتظري ١٥ دقيقة ثم حاولي مرة أخرى.' };
  var ph = normPhone(key);
  var u = rows('Users').filter(function (x) {
    return normUser(x.username) === key || phoneEq(x.phone, ph);
  })[0];
  if (!u || hashPw(pw, u.salt) !== u.hash) { c.put(fk, String(fails + 1), 900); return { ok: false, error: 'بيانات الدخول غير صحيحة.' }; }
  if (!bool(u.active)) return { ok: false, error: 'هذا الحساب موقوف. تواصلي مع معلمتك أو المشرفة.' };
  c.remove(fk);
  var LK = LockService.getScriptLock(); LK.waitLock(20000);
  try { touch(u); var t = newSession(u); } finally { LK.releaseLock(); }
  return { ok: true, token: t, user: pub(u) };
}
function googleLogin(req) {
  var cid = PropertiesService.getScriptProperties().getProperty('GOOGLE_CLIENT_ID');
  if (!cid) return { ok: false, error: 'الدخول بحساب Google غير مفعّل بعد.' };
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(req.idToken || ''), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return { ok: false, error: 'تعذّر التحقق من حساب Google.' };
  var info = JSON.parse(r.getContentText());
  if (info.aud !== cid || String(info.email_verified) !== 'true') return { ok: false, error: 'تعذّر التحقق من حساب Google.' };
  var email = String(info.email).toLowerCase();
  var u = rows('Users').filter(function (x) { return String(x.email).toLowerCase() === email; })[0];
  if (!u) return { ok: false, error: 'حساب Google هذا (' + email + ') غير مسجّل في المنصة. اطلبي من معلمتك إضافته لحسابك.' };
  if (!bool(u.active)) return { ok: false, error: 'هذا الحساب موقوف. تواصلي مع معلمتك أو المشرفة.' };
  var LK = LockService.getScriptLock(); LK.waitLock(20000);
  try { touch(u); var t = newSession(u); } finally { LK.releaseLock(); }
  return { ok: true, token: t, user: pub(u) };
}

/* ---------- الصلاحيات ---------- */
function isAdmin(me) { return me.role === 'admin'; }
function myGroups(me) {
  var g = rows('Groups');
  return isAdmin(me) ? g : g.filter(function (x) { return x.teacherId === me.id; });
}
function canGroup(me, gid) { return myGroups(me).some(function (g) { return g.id === gid; }); }
function canUser(me, u) {
  if (!u) return false;
  if (isAdmin(me)) return true;
  return me.role === 'teacher' && u.role === 'student' && canGroup(me, u.groupId);
}
function need(cond, msg) { if (!cond) throw new Error(msg || 'ليس لديكِ صلاحية لهذا الإجراء.'); }
function log(me, action, target, details) {
  add('Audit', { at: now(), actorId: me.id, actorName: me.name + ' (' + (ROLE_AR[me.role] || me.role) + ')', action: action, target: target || '', details: details || '' });
}
function uniqueCheck(users, o, selfId) {
  var un = normUser(o.username), ph = normPhone(o.phone), em = String(o.email || '').toLowerCase();
  users.forEach(function (x) {
    if (x.id === selfId) return;
    if (un && normUser(x.username) === un) throw new Error('اسم المستخدم «' + o.username + '» مستخدم لحساب آخر.');
    if (ph && phoneEq(x.phone, ph)) throw new Error('رقم الموبايل مستخدم لحساب آخر.');
    if (em && String(x.email).toLowerCase() === em) throw new Error('بريد Google مستخدم لحساب آخر.');
  });
}
function validPw(pw) { pw = String(pw || ''); if (pw.length < 4) throw new Error('كلمة المرور لازم تكون ٤ حروف أو أرقام على الأقل.'); return pw; }

/* الطلبات التي تكتب في الجدول تُنفّذ واحدًا واحدًا */
var WRITES = { logout: 1, changePassword: 1, createUser: 1, updateUser: 1, resetPassword: 1, createGroup: 1, updateGroup: 1, setAttendance: 1, addHomework: 1, deleteHomework: 1, addNote: 1, deleteNote: 1, addRecord: 1, deleteRecord: 1, addCert: 1, deleteCert: 1, resetVerse: 1 };

var API = {
  me: function (me) { return { ok: true, user: pub(me) }; },
  touch: function (me) {
    var last = me.lastLogin ? new Date(me.lastLogin).getTime() : 0;
    if (Date.now() - last > 3600e3) touch(me);
    return { ok: true };
  },
  logout: function (me) {
    var s = rows('Sessions').filter(function (x) { return x.token === me.token; })[0];
    if (s) del('Sessions', s._r);
    CacheService.getScriptCache().remove('s_' + me.token);
    return { ok: true };
  },
  changePassword: function (me, r) {
    if (!bool(me.mustChange)) need(hashPw(String(r.old || ''), me.salt) === me.hash, 'كلمة المرور الحالية غير صحيحة.');
    me.salt = Utilities.getUuid(); me.hash = hashPw(validPw(r.password), me.salt); me.mustChange = false;
    put('Users', me); log(me, 'تغيير كلمة المرور', me.name);
    return { ok: true };
  },

  /* ----- التقدم ----- */
  loadProgress: function (me) {
    var p = progOf(me.id);
    return { ok: true, data: p ? joinData(p) : null, updatedAt: p ? p.updatedAt : null };
  },
  saveProgress: function (me, r) {
    var data = JSON.stringify(r.data || {}), sum = JSON.stringify(r.summary || {}).slice(0, CHUNK);
    if (data.length > CHUNK * 5) throw new Error('حجم بيانات التقدم كبير جدًا.');
    var p = progOf(me.id);
    /* لا نقبل نسخة أقدم من المحفوظة (جهازان لنفس الطالبة) */
    if (p && r.data && r.data._t) { var old = joinData(p); if (old && +old._t > +r.data._t) return { ok: true, stale: true, data: old }; }
    var o = p || { userId: me.id };
    ['data', 'data2', 'data3', 'data4', 'data5'].forEach(function (k, i) { o[k] = data.slice(i * CHUNK, (i + 1) * CHUNK); });
    o.summary = sum; o.updatedAt = now();
    /* سرعة: صفوف التقدم وصفوف الحسابات لا تُحذف أبدًا، فتحديث صف الطالبة نفسها لا يحتاج قفل المنصة كلها
       (فلا تنتظر الطالبات بعضهن). القفل فقط عند إضافة صف جديد. */
    if (p) { put('Progress', o); return { ok: true }; }
    var L = LockService.getScriptLock(); L.waitLock(20000);
    try { delete MEMO.Progress; var q = progOf(me.id); if (q) { o._r = q._r; put('Progress', o); } else add('Progress', o); }
    finally { L.releaseLock(); }
    return { ok: true };
  },

  /* ----- صفحة «حلقتي» للطالبة ----- */
  myHalaqa: function (me) {
    var g = rows('Groups').filter(function (x) { return x.id === me.groupId; })[0];
    var t = g && rows('Users').filter(function (x) { return x.id === g.teacherId; })[0];
    return {
      ok: true,
      group: g ? { id: g.id, name: g.name, teacher: t ? t.name : '' } : null,
      homework: g ? rows('Homework').filter(function (h) { return h.groupId === g.id; }).map(hw).reverse() : [],
      notes: rows('Notes').filter(function (n) { return n.userId === me.id; }).map(note).reverse(),
      attendance: rows('Attendance').filter(function (a) { return a.userId === me.id; }).map(function (a) { return { date: day(a.date), status: a.status }; }),
      certificates: rows('Certificates').filter(function (c) { return c.userId === me.id; }).map(cert).reverse()
    };
  },
  myReport: function (me, r) { return { ok: true, report: studentReport(me, r.from, r.to) }; },

  /* ----- لوحة المعلمة والمشرفة ----- */
  groups: function (me) {
    need(me.role !== 'student');
    var users = rows('Users');
    var g = myGroups(me).map(function (x) {
      var t = users.filter(function (u) { return u.id === x.teacherId; })[0];
      return { id: x.id, name: x.name, teacherId: x.teacherId, teacher: t ? t.name : '', active: bool(x.active), count: users.filter(function (u) { return u.role === 'student' && u.groupId === x.id && bool(u.active); }).length };
    });
    return { ok: true, groups: g, teachers: isAdmin(me) ? users.filter(function (u) { return u.role === 'teacher' || u.role === 'admin'; }).map(pub) : [pub(me)] };
  },
  group: function (me, r) {
    need(me.role !== 'student' && canGroup(me, r.groupId));
    var prog = progSummaries();
    var st = rows('Users').filter(function (u) { return u.role === 'student' && u.groupId === r.groupId; }).map(function (u) {
      var o = pub(u), p = prog[u.id];
      o.summary = p && p.summary ? JSON.parse(p.summary) : null; o.activeAt = p ? p.updatedAt : '';
      return o;
    });
    var att = rows('Attendance').filter(function (a) { return a.groupId === r.groupId; }).map(function (a) { return { date: day(a.date), userId: a.userId, status: a.status }; });
    return { ok: true, students: st, homework: rows('Homework').filter(function (h) { return h.groupId === r.groupId; }).map(hw).reverse(), attendance: att };
  },
  student: function (me, r) {
    var u = rows('Users').filter(function (x) { return x.id === r.id; })[0];
    need(canUser(me, u));
    var p = progOf(u.id), o = pub(u);
    o.summary = p && p.summary ? JSON.parse(p.summary) : null; o.activeAt = p ? p.updatedAt : '';
    return { ok: true, user: o, notes: rows('Notes').filter(function (n) { return n.userId === u.id; }).map(note).reverse(),
      records: rows('Records').filter(function (x) { return x.userId === u.id; }).map(rec).sort(function (a, b) { return a.date < b.date ? 1 : -1; }),
      certificates: rows('Certificates').filter(function (c) { return c.userId === u.id; }).map(cert).reverse(),
      attendance: rows('Attendance').filter(function (a) { return a.userId === u.id; }).map(function (a) { return { date: day(a.date), status: a.status }; }) };
  },
  users: function (me, r) {
    need(isAdmin(me));
    var prog = progSummaries();
    return { ok: true, users: rows('Users').map(function (u) { var o = pub(u), p = prog[u.id]; o.summary = p && p.summary ? JSON.parse(p.summary) : null; o.activeAt = p ? p.updatedAt : ''; return o; }) };
  },
  createUser: function (me, r) {
    var role = r.role || 'student';
    need(isAdmin(me) || (me.role === 'teacher' && role === 'student'));
    need(['admin', 'teacher', 'student'].indexOf(role) >= 0, 'نوع الحساب غير صحيح.');
    var o = { name: txt(r.name, 80), username: normUser(txt(r.username, 40)), phone: normPhone(r.phone), email: txt(r.email, 120).toLowerCase() };
    need(o.name, 'اكتبي الاسم.');
    need(o.username || o.phone, 'لازم رقم موبايل أو اسم مستخدم للدخول.');
    if (o.username) need(/^[a-z0-9._\-]{3,40}$/.test(o.username), 'اسم المستخدم بالحروف الإنجليزية أو الأرقام فقط (٣ على الأقل).');
    if (o.phone) need(o.phone.length >= 7 && o.phone.length <= 15, 'رقم الموبايل غير صحيح.');
    var users = rows('Users'); uniqueCheck(users, o);
    var gid = role === 'student' ? String(r.groupId || '') : '';
    if (role === 'student') need(gid && canGroup(me, gid), 'اختاري حلقة الطالبة.');
    var salt = Utilities.getUuid();
    var u = { id: uid('u'), role: role, name: o.name, username: o.username, phone: o.phone ? "'" + o.phone : '', email: o.email, groupId: gid, active: true, salt: salt, hash: hashPw(validPw(r.password), salt), mustChange: role !== 'student' && !!r.mustChange, createdBy: me.id, createdAt: now(), lastLogin: '' };
    add('Users', u);
    log(me, 'إنشاء حساب ' + (ROLE_AR[role] || role), u.name, gid ? 'الحلقة: ' + groupName(gid) : '');
    return { ok: true, user: pub(u) };
  },
  updateUser: function (me, r) {
    var users = rows('Users'), u = users.filter(function (x) { return x.id === r.id; })[0];
    need(canUser(me, u));
    var ch = [];
    if (r.name !== undefined) { var n = txt(r.name, 80); need(n, 'اكتبي الاسم.'); if (n !== u.name) { ch.push('الاسم'); u.name = n; } }
    var o = { username: r.username !== undefined ? normUser(txt(r.username, 40)) : normUser(u.username), phone: r.phone !== undefined ? normPhone(r.phone) : normPhone(u.phone), email: r.email !== undefined ? txt(r.email, 120).toLowerCase() : String(u.email).toLowerCase() };
    need(o.username || o.phone, 'لازم رقم موبايل أو اسم مستخدم للدخول.');
    if (o.username) need(/^[a-z0-9._\-]{3,40}$/.test(o.username), 'اسم المستخدم بالحروف الإنجليزية أو الأرقام فقط (٣ على الأقل).');
    uniqueCheck(users, o, u.id);
    if (o.username !== normUser(u.username)) ch.push('اسم المستخدم');
    if (o.phone !== normPhone(u.phone)) ch.push('رقم الموبايل');
    if (o.email !== String(u.email).toLowerCase()) ch.push('بريد Google');
    u.username = o.username; u.phone = o.phone ? "'" + o.phone : ''; u.email = o.email;
    if (r.groupId !== undefined && r.groupId !== u.groupId && u.role === 'student') {
      need(canGroup(me, r.groupId), 'لا يمكنكِ النقل لهذه الحلقة.');
      ch.push('النقل من «' + groupName(u.groupId) + '» إلى «' + groupName(r.groupId) + '»'); u.groupId = r.groupId;
    }
    if (r.active !== undefined && bool(r.active) !== bool(u.active)) {
      need(u.id !== me.id, 'لا يمكنكِ إيقاف حسابك.');
      u.active = bool(r.active); ch.push(u.active ? 'تفعيل الحساب' : 'إيقاف الحساب');
    }
    if (r.role !== undefined && r.role !== u.role) {
      need(isAdmin(me) && u.id !== me.id && ['admin', 'teacher'].indexOf(r.role) >= 0 && u.role !== 'student');
      ch.push('الدور: ' + ROLE_AR[r.role]); u.role = r.role;
    }
    put('Users', u);
    if (ch.length) log(me, 'تعديل حساب', u.name, ch.join('، '));
    return { ok: true, user: pub(u) };
  },
  resetPassword: function (me, r) {
    var u = rows('Users').filter(function (x) { return x.id === r.id; })[0];
    need(canUser(me, u));
    u.salt = Utilities.getUuid(); u.hash = hashPw(validPw(r.password), u.salt); u.mustChange = false;
    put('Users', u);
    var c = CacheService.getScriptCache();
    rows('Sessions').filter(function (s) { return s.userId === u.id; }).reverse().forEach(function (s) { c.remove('s_' + s.token); del('Sessions', s._r); });
    log(me, 'تغيير كلمة مرور', u.name);
    return { ok: true };
  },
  createGroup: function (me, r) {
    need(isAdmin(me));
    var name = txt(r.name, 80); need(name, 'اكتبي اسم الحلقة.');
    var t = rows('Users').filter(function (u) { return u.id === r.teacherId && (u.role === 'teacher' || u.role === 'admin'); })[0];
    need(t, 'اختاري معلمة الحلقة.');
    var g = { id: uid('g'), name: name, teacherId: t.id, active: true, createdAt: now() };
    add('Groups', g); log(me, 'إنشاء حلقة', name, 'المعلمة: ' + t.name);
    return { ok: true, group: g };
  },
  updateGroup: function (me, r) {
    need(isAdmin(me));
    var g = rows('Groups').filter(function (x) { return x.id === r.id; })[0]; need(g, 'الحلقة غير موجودة.');
    var ch = [];
    if (r.name !== undefined) { var n = txt(r.name, 80); need(n, 'اكتبي اسم الحلقة.'); if (n !== g.name) { ch.push('الاسم: ' + n); g.name = n; } }
    if (r.teacherId !== undefined && r.teacherId !== g.teacherId) {
      var t = rows('Users').filter(function (u) { return u.id === r.teacherId && (u.role === 'teacher' || u.role === 'admin'); })[0]; need(t, 'اختاري معلمة الحلقة.');
      ch.push('المعلمة: ' + t.name); g.teacherId = t.id;
    }
    if (r.active !== undefined && bool(r.active) !== bool(g.active)) { g.active = bool(r.active); ch.push(g.active ? 'تفعيل' : 'إيقاف'); }
    put('Groups', g); if (ch.length) log(me, 'تعديل حلقة', g.name, ch.join('، '));
    return { ok: true };
  },
  setAttendance: function (me, r) {
    need(me.role !== 'student' && canGroup(me, r.groupId));
    var date = String(r.date || '').slice(0, 10); need(/^\d{4}-\d{2}-\d{2}$/.test(date), 'اختاري التاريخ.');
    var marks = r.marks || {}, ok = { 'حاضرة': 1, 'غائبة': 1, 'معتذرة': 1, 'متأخرة': 1 };
    var students = rows('Users').filter(function (u) { return u.role === 'student' && u.groupId === r.groupId; }).map(function (u) { return u.id; });
    var old = rows('Attendance').filter(function (a) { return a.groupId === r.groupId && day(a.date) === date; });
    old.reverse().forEach(function (a) { del('Attendance', a._r); });
    var n = 0;
    Object.keys(marks).forEach(function (id) {
      if (students.indexOf(id) < 0 || !ok[marks[id]]) return;
      add('Attendance', { groupId: r.groupId, date: "'" + date, userId: id, status: marks[id], by: me.id, at: now() }); n++;
    });
    log(me, old.length ? 'تعديل الحضور' : 'تسجيل الحضور', groupName(r.groupId), date + ' · ' + n + ' طالبة');
    return { ok: true };
  },
  addHomework: function (me, r) {
    need(me.role !== 'student' && canGroup(me, r.groupId));
    var t = txt(r.text, 500); need(t, 'اكتبي الواجب.');
    var h = { id: uid('h'), groupId: r.groupId, text: t, due: r.due ? "'" + String(r.due).slice(0, 10) : '', by: me.id, createdAt: now() };
    add('Homework', h); log(me, 'إضافة واجب', groupName(r.groupId), t.slice(0, 80));
    return { ok: true };
  },
  deleteHomework: function (me, r) {
    var h = rows('Homework').filter(function (x) { return x.id === r.id; })[0]; need(h && canGroup(me, h.groupId));
    del('Homework', h._r); log(me, 'حذف واجب', groupName(h.groupId), String(h.text).slice(0, 80));
    return { ok: true };
  },
  addNote: function (me, r) {
    var u = rows('Users').filter(function (x) { return x.id === r.userId; })[0]; need(canUser(me, u));
    var t = txt(r.note, 600), g = txt(r.grade, 20); need(t || g, 'اكتبي الملاحظة أو الدرجة.');
    add('Notes', { id: uid('n'), userId: u.id, teacherId: me.id, date: now(), note: t, grade: g ? "'" + g : '' });
    log(me, 'ملاحظة/درجة لطالبة', u.name, (g ? 'الدرجة: ' + g + ' · ' : '') + t.slice(0, 80));
    return { ok: true };
  },
  deleteNote: function (me, r) {
    var n = rows('Notes').filter(function (x) { return x.id === r.id; })[0]; need(n);
    var u = rows('Users').filter(function (x) { return x.id === n.userId; })[0]; need(canUser(me, u));
    del('Notes', n._r); log(me, 'حذف ملاحظة', u ? u.name : '');
    return { ok: true };
  },
  /* ----- سجل التسميع: المعلمة تسجّل المحفوظ (وكمان المحفوظ قبل المنصة) ----- */
  addRecord: function (me, r) {
    var u = rows('Users').filter(function (x) { return x.id === r.userId; })[0]; need(canUser(me, u));
    var f = +r.from, t = +r.to, kind = String(r.kind || '');
    need(KIND_AR[kind], 'اختاري نوع التسجيل.');
    need(f >= 1 && t <= 286 && f <= t && Math.floor(f) === f && Math.floor(t) === t, 'أرقام الآيات من ١ إلى ٢٨٦، و«من» أصغر من «إلى» أو تساويها.');
    var date = String(r.date || '').slice(0, 10); need(/^\d{4}-\d{2}-\d{2}$/.test(date), 'اختاري التاريخ.');
    add('Records', { id: uid('r'), userId: u.id, date: "'" + date, from: f, to: t, kind: kind, note: txt(r.note, 300), by: me.id, at: now() });
    log(me, 'تسجيل تسميع', u.name, KIND_AR[kind] + ': الآيات ' + f + '–' + t + ' · ' + date);
    return { ok: true };
  },
  deleteRecord: function (me, r) {
    var x = rows('Records').filter(function (y) { return y.id === r.id; })[0]; need(x);
    var u = rows('Users').filter(function (y) { return y.id === x.userId; })[0]; need(canUser(me, u));
    del('Records', x._r); log(me, 'حذف تسجيل تسميع', u ? u.name : '', KIND_AR[x.kind] + ': الآيات ' + x.from + '–' + x.to);
    return { ok: true };
  },

  /* ----- التقارير (من السجلات الفعلية فقط) ----- */
  report: function (me, r) {
    var u = rows('Users').filter(function (x) { return x.id === r.userId; })[0]; need(canUser(me, u));
    return { ok: true, report: studentReport(u, r.from, r.to) };
  },
  groupReport: function (me, r) {
    need(me.role !== 'student' && canGroup(me, r.groupId));
    var g = rows('Groups').filter(function (x) { return x.id === r.groupId; })[0];
    var st = rows('Users').filter(function (u) { return u.role === 'student' && u.groupId === r.groupId && bool(u.active); });
    var t = rows('Users').filter(function (u) { return u.id === g.teacherId; })[0];
    return { ok: true, group: { id: g.id, name: g.name, teacher: t ? t.name : '' }, from: rng(r).from, to: rng(r).to,
      homework: rows('Homework').filter(function (h) { return h.groupId === g.id && inRange(dayOf(h.createdAt), rng(r)); }).map(hw),
      students: st.map(function (u) { return studentReport(u, r.from, r.to); }) };
  },

  /* ----- لوحة المعلمة والمشرفة: ملخص من السجلات الفعلية فقط ----- */
  dash: function (me) {
    need(me.role !== 'student');
    var users = rows('Users'), td = day(new Date());
    var prog = progSummaries();
    var att = rows('Attendance'), hwk = rows('Homework');
    var gs = myGroups(me).filter(function (g) { return bool(g.active); });
    var ids = {}; gs.forEach(function (g) { ids[g.id] = 1; });
    var groups = gs.map(function (g) {
      var t = users.filter(function (u) { return u.id === g.teacherId; })[0], last = '';
      att.forEach(function (a) { if (a.groupId === g.id) { var d = day(a.date); if (d > last) last = d; } });
      var h = hwk.filter(function (x) { return x.groupId === g.id; }).map(hw);
      return { id: g.id, name: g.name, teacher: t ? t.name : '', count: users.filter(function (u) { return u.role === 'student' && u.groupId === g.id && bool(u.active); }).length,
        lastAtt: last, todayAtt: last === td, lastHw: h.length ? h[h.length - 1] : null };
    });
    var students = users.filter(function (u) { return u.role === 'student' && bool(u.active) && ids[u.groupId]; }).map(function (u) {
      var p = prog[u.id], sm = p && p.summary ? JSON.parse(p.summary) : null;
      return { id: u.id, name: u.name, groupId: u.groupId, phone: u.phone ? String(u.phone).replace(/^'/, '') : '', lastLogin: u.lastLogin, activeAt: p ? p.updatedAt : '', saved: sm ? sm.saved : 0, review: sm ? sm.review : 0 };
    });
    var out = { ok: true, today: td, groups: groups, students: students };
    if (isAdmin(me)) out.staff = users.filter(function (u) { return u.role !== 'student'; }).map(function (u) { return { id: u.id, name: u.name, role: u.role, active: bool(u.active), lastLogin: u.lastLogin }; });
    return out;
  },
  /* كل الشهادات التي تراها المعلمة (طالبات حلقاتها) أو المشرفة (الكل) */
  certs: function (me) {
    need(me.role !== 'student');
    var users = rows('Users'), byId = {}; users.forEach(function (u) { byId[u.id] = u; });
    var list = rows('Certificates').filter(function (c) { return canUser(me, byId[c.userId]); }).map(function (c) { var o = cert(c), u = byId[c.userId]; o.userId = c.userId; o.groupId = u ? u.groupId : ''; return o; }).reverse();
    return { ok: true, certificates: list, groups: myGroups(me).map(function (g) { return { id: g.id, name: g.name }; }) };
  },
  /* تقرير كل الحلقات للمشرفة في فترة */
  allReport: function (me, r) {
    need(isAdmin(me)); var R = rng(r);
    /* لا قراءة لجدول التقدم كله: صف كل طالبة يُقرأ وحده ويُحفظ في ذاكرة الطلب */
    var users = rows('Users');
    return { ok: true, from: R.from, to: R.to, groups: rows('Groups').filter(function (g) { return bool(g.active); }).map(function (g) {
      var t = users.filter(function (u) { return u.id === g.teacherId; })[0];
      var S = users.filter(function (u) { return u.role === 'student' && u.groupId === g.id && bool(u.active); }).map(function (u) { return studentReport(u, R.from, R.to); });
      var ad = 0, ap = 0; S.forEach(function (x) { ad += x.attendance.days; ap += x.attendance.counts['حاضرة'] + x.attendance.counts['متأخرة']; });
      return { id: g.id, name: g.name, teacher: t ? t.name : '', students: S.length,
        newVerses: S.reduce(function (n, x) { return n + x.newVerses; }, 0), reviewVerses: S.reduce(function (n, x) { return n + x.reviewVerses; }, 0),
        quizzes: S.reduce(function (n, x) { return n + x.quizzes.count; }, 0), attDays: ad, attPct: ad ? Math.round(ap / ad * 100) : null };
    }) };
  },

  /* ----- الشهادات: تمنحها المعلمة أو المشرفة ----- */
  addCert: function (me, r) {
    var u = rows('Users').filter(function (x) { return x.id === r.userId; })[0]; need(canUser(me, u));
    var title = txt(r.title, 120), reason = txt(r.reason, 400);
    need(reason || title, 'اكتبي سبب الشهادة.');
    var date = String(r.date || '').slice(0, 10); need(/^\d{4}-\d{2}-\d{2}$/.test(date), 'اختاري التاريخ.');
    var y = date.slice(0, 4), n = rows('Certificates').filter(function (c) { return String(c.no).indexOf('AB-' + y + '-') === 0; }).length + 1;
    var c = { id: uid('c'), no: 'AB-' + y + '-' + ('000' + n).slice(-4), userId: u.id, date: "'" + date, title: title, reason: reason, by: me.id, at: now() };
    add('Certificates', c); log(me, 'منح شهادة', u.name, c.no + ' · ' + (title || reason).slice(0, 80));
    c.date = date;
    return { ok: true, certificate: cert(c) };
  },
  deleteCert: function (me, r) {
    var c = rows('Certificates').filter(function (x) { return x.id === r.id; })[0]; need(c);
    var u = rows('Users').filter(function (x) { return x.id === c.userId; })[0]; need(canUser(me, u));
    del('Certificates', c._r); log(me, 'حذف شهادة', u ? u.name : '', c.no + ' · ' + c.title);
    return { ok: true };
  },

  /* إعادة ضبط حالة آية واحدة لطالبة (تصحيح احتساب خاطئ) — للمعلمة والمشرفة */
  resetVerse: function (me, r) {
    var u = rows('Users').filter(function (x) { return x.id === r.userId; })[0]; need(canUser(me, u));
    var n = +r.verse; need(n >= 1 && n <= 286 && Math.floor(n) === n, 'رقم الآية من ١ إلى ٢٨٦.');
    var p = progOf(u.id), data = p ? joinData(p) : null;
    if (!p || !data || !data.verses || !data.verses[n]) return { ok: true, changed: false };
    delete data.verses[n];
    data._t = Date.now(); /* نسخة أحدث حتى يعتمدها جهاز الطالبة عند الدخول */
    var s = JSON.stringify(data), o = p;
    ['data', 'data2', 'data3', 'data4', 'data5'].forEach(function (k, i) { o[k] = s.slice(i * CHUNK, (i + 1) * CHUNK); });
    o.summary = JSON.stringify(summarize(data)).slice(0, CHUNK); o.updatedAt = now();
    put('Progress', o);
    log(me, 'إعادة ضبط حالة آية', u.name, 'الآية ' + n);
    return { ok: true, changed: true };
  },
  audit: function (me, r) {
    need(isAdmin(me));
    var a = rows('Audit').reverse().slice(0, Math.min(+r.limit || 300, 1000));
    return { ok: true, items: a.map(function (x) { return { at: x.at, actor: x.actorName, action: x.action, target: x.target, details: x.details }; }) };
  }
};

/* حدود الأرباع العشرين (مطابقة js/data/baqarah-index.js) لحساب الملخص على الخادم */
var RUBS = [[1,25],[26,43],[44,59],[60,74],[75,91],[92,105],[106,123],[124,141],[142,157],[158,176],[177,188],[189,202],[203,218],[219,232],[233,242],[243,252],[253,262],[263,271],[272,282],[283,286]];
function verseStatus(data, n) {
  var r = (data.verses || {})[n];
  if (!r) return 'new';
  if (r.flag || r.lastOk === false) return 'review';
  var days = {}; (r.passes || []).forEach(function (d) { days[d] = 1; });
  var k = Object.keys(days).length;
  if (k >= 2) return 'master';
  if (k >= 1) return 'saved';
  if (r.reps || r.seen) return 'doing';
  return 'new';
}
function summarize(data) {
  var S = { saved: 0, master: 0, review: 0, doing: 0, total: 0, rubs: [], quizzes: (data.quizzes || []).slice(0, 5), last: '' };
  RUBS.forEach(function (rb, i) {
    var d = 0, m = 0, rv = 0, st = false;
    for (var n = rb[0]; n <= rb[1]; n++) {
      var x = verseStatus(data, n); S.total++;
      if (x !== 'new') st = true;
      if (x === 'saved' || x === 'master') d++;
      if (x === 'master') m++;
      if (x === 'review') rv++;
      if (x === 'doing') S.doing++;
    }
    S.saved += d; S.master += m; S.review += rv;
    if (st) S.rubs.push({ id: i + 1, done: d, master: m, review: rv, total: rb[1] - rb[0] + 1 });
  });
  Object.keys(data.verses || {}).forEach(function (n) { var v = data.verses[n]; if (v.last && v.last > S.last) S.last = v.last; });
  (data.quizzes || []).forEach(function (q) { if (q.date && q.date > S.last) S.last = q.date; });
  return S;
}
/* فهارس داخل الطلب الواحد: تُبنى مرة واحدة بدل إعادة مسح الجداول لكل طالبة/سجل */
var IDX = null;
function idx() {
  if (IDX) return IDX;
  var users = {}, groups = {}, recs = {}, atts = {}, notes = {}, hws = {}, gDays = {};
  rows('Users').forEach(function (u) { users[u.id] = u; });
  rows('Groups').forEach(function (g) { groups[g.id] = g; });
  rows('Records').forEach(function (x) { (recs[x.userId] = recs[x.userId] || []).push(x); });
  rows('Attendance').forEach(function (a) {
    (atts[a.userId] = atts[a.userId] || []).push(a);
    (gDays[a.groupId] = gDays[a.groupId] || {})[day(a.date)] = 1;
  });
  rows('Notes').forEach(function (n) { (notes[n.userId] = notes[n.userId] || []).push(n); });
  rows('Homework').forEach(function (h) { (hws[h.groupId] = hws[h.groupId] || []).push(h); });
  return IDX = { users: users, groups: groups, recs: recs, atts: atts, notes: notes, hws: hws, gDays: gDays, prog: {} };
}
function userName(id) { var u = idx().users[id]; return u ? u.name : ''; }
/* بيانات تقدم طالبة محللة مرة واحدة في الطلب (لا إعادة قراءة/تحليل لكل تقرير) */
function progParsed(id) {
  var c = idx().prog;
  if (c[id]) return c[id];
  var p = progOf(id);
  return c[id] = { row: p, data: p ? joinData(p) : null, sum: p && p.summary ? JSON.parse(p.summary) : null };
}
function joinData(p) {
  var s = [p.data, p.data2, p.data3, p.data4, p.data5].map(function (x) { return x === undefined || x === null ? '' : String(x); }).join('');
  if (!s) return null;
  try { return JSON.parse(s); } catch (e) { return null; }
}
var KIND_AR = { 'new': 'حفظ جديد', review: 'مراجعة', before: 'محفوظ قبل المنصة' };
function rec(x) { return { id: x.id, date: day(x.date), from: +x.from, to: +x.to, kind: x.kind, note: x.note, by: userName(x.by) }; }
function cert(c) {
  return { id: c.id, no: c.no, date: day(c.date), title: c.title, reason: c.reason, by: userName(c.by), student: userName(c.userId) };
}
function dayOf(iso) { if (!iso) return ''; if (iso instanceof Date) return day(iso); var s = String(iso); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; var d = new Date(s); return isNaN(d) ? s.slice(0, 10) : Utilities.formatDate(d, 'Asia/Kuwait', 'yyyy-MM-dd'); }
function rng(r) {
  var f = String(r.from || '').slice(0, 10), t = String(r.to || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || !/^\d{4}-\d{2}-\d{2}$/.test(t) || f > t) throw new Error('اختاري فترة صحيحة (من تاريخ إلى تاريخ).');
  return { from: f, to: t };
}
function inRange(d, R) { return !!d && d >= R.from && d <= R.to; }
/* تقرير طالبة في فترة: كل رقم محسوب من سجل موجود (اختبارات المنصة، سجل التسميع، الحضور، الملاحظات، الواجبات) */
function studentReport(u, from, to) {
  var R = rng({ from: from, to: to });
  var pp = progParsed(u.id), data = pp.data, sum = pp.sum;
  var platNew = [], quizzes = [], since = '';
  if (data) {
    Object.keys(data.verses || {}).forEach(function (n) { var v = data.verses[n], f = v.first || (v.passes || [])[0]; if (f && (!since || f < since)) since = f; if (inRange(f, R)) platNew.push(+n); });
    quizzes = (data.quizzes || []).filter(function (q) { return inRange(q.date, R); });
  }
  var recs = (idx().recs[u.id] || []).map(rec);
  var inR = recs.filter(function (x) { return inRange(x.date, R); });
  var setOf = function (list) { var s = {}; list.forEach(function (x) { for (var n = x.from; n <= x.to; n++) s[n] = 1; }); return s; };
  var tNew = setOf(inR.filter(function (x) { return x.kind === 'new'; })), allNew = {};
  Object.keys(tNew).forEach(function (n) { allNew[n] = 1; }); platNew.forEach(function (n) { allNew[n] = 1; });
  var before = setOf(recs.filter(function (x) { return x.kind === 'before'; }));
  var rev = setOf(inR.filter(function (x) { return x.kind === 'review'; }));
  var att = (idx().atts[u.id] || []).filter(function (a) { return inRange(day(a.date), R); });
  var ac = { 'حاضرة': 0, 'متأخرة': 0, 'غائبة': 0, 'معتذرة': 0 }; att.forEach(function (a) { if (ac[a.status] !== undefined) ac[a.status]++; });
  var notes = (idx().notes[u.id] || []).filter(function (n) { return inRange(dayOf(n.date), R); }).map(note);
  var hwk = (idx().hws[u.groupId] || []).filter(function (h) { return inRange(dayOf(h.createdAt), R); }).map(hw);
  var g = idx().groups[u.groupId];
  /* رقم الحلقة = عدد أيام الحضور المسجّلة للحلقة حتى نهاية الفترة (من السجل الفعلي فقط) */
  var gDays = {}; Object.keys(idx().gDays[u.groupId] || {}).forEach(function (d) { if (!R.to || d <= R.to) gDays[d] = 1; });
  var allHw = (idx().hws[u.groupId] || []).filter(function (h) { return !R.to || dayOf(h.createdAt) <= R.to; }).map(hw);
  var qOk = quizzes.reduce(function (s, q) { return s + (+q.ok || 0); }, 0), qT = quizzes.reduce(function (s, q) { return s + (+q.total || 0); }, 0);
  return {
    user: { id: u.id, name: u.name, phone: u.phone ? String(u.phone).replace(/^'/, '') : '' },
    group: g ? g.name : '', from: R.from, to: R.to,
    newVerses: Object.keys(allNew).length, newPlatform: platNew.length, newTeacher: Object.keys(tNew).length,
    reviewVerses: Object.keys(rev).length, beforeVerses: Object.keys(before).length,
    records: inR,
    now: sum ? { saved: sum.saved, master: sum.master, review: sum.review } : null,
    quizzes: { count: quizzes.length, ok: qOk, total: qT, list: quizzes.slice(0, 10) },
    attendance: { days: att.length, counts: ac, pct: att.length ? Math.round((ac['حاضرة'] + ac['متأخرة']) / att.length * 100) : null },
    notes: notes, homework: hwk,
    sessionNo: Object.keys(gDays).length, lastHomework: allHw.length ? allHw[allHw.length - 1] : null,
    trackingSince: recs.map(function (x) { return x.date; }).concat(since ? [since] : []).sort()[0] || ''
  };
}
function groupName(id) { var g = idx().groups[id]; return g ? g.name : '—'; }
function day(d) { if (d instanceof Date) return Utilities.formatDate(d, 'Asia/Kuwait', 'yyyy-MM-dd'); return String(d).slice(0, 10); }
function hw(h) { return { id: h.id, text: h.text, due: h.due ? day(h.due) : '', createdAt: h.createdAt }; }
function note(n) {
  return { id: n.id, date: n.date, note: n.note, grade: String(n.grade), by: userName(n.teacherId) };
}

/* ============================================================
   الإعداد لمرة واحدة: شغّلي setup من المحرر.
   تُنشئ الأوراق وحساب المشرفة الأول، وتكتب بيانات الدخول في «سجل التنفيذ».
   ============================================================ */
function setup() {
  Object.keys(SHEETS).forEach(sh);
  var first = ss().getSheetByName('Sheet1') || ss().getSheetByName('ورقة1');
  if (first && first.getLastRow() === 0 && ss().getSheets().length > 1) ss().deleteSheet(first);
  if (rows('Users').some(function (u) { return u.role === 'admin'; })) { Logger.log('يوجد حساب مشرفة بالفعل. لم يتغير شيء.'); return; }
  var pw = String(Math.floor(100000 + Math.random() * 900000)), salt = Utilities.getUuid();
  add('Users', { id: uid('u'), role: 'admin', name: 'المشرفة', username: 'admin', phone: '', email: '', groupId: '', active: true, salt: salt, hash: hashPw(pw, salt), mustChange: true, createdBy: 'setup', createdAt: now(), lastLogin: '' });
  Logger.log('تم الإعداد. ادخلي المنصة باسم المستخدم: admin  وكلمة المرور المؤقتة: ' + pw + '  (ستُطلب منكِ كلمة مرور جديدة).');
}
/* ============================================================
   النسخ الاحتياطي: نسخة كاملة من الجدول كل يوم في مجلد على Google Drive،
   ويُحتفظ بآخر ٣٠ نسخة. شغّلي installDailyBackup مرة واحدة فقط.
   ============================================================ */
var BACKUP_FOLDER = 'رحلة أهل البقرة — نسخ احتياطية';
var BACKUP_KEEP = 30;
function backup() {
  var f = DriveApp.getFoldersByName(BACKUP_FOLDER), folder = f.hasNext() ? f.next() : DriveApp.createFolder(BACKUP_FOLDER);
  var name = 'نسخة ' + Utilities.formatDate(new Date(), 'Asia/Kuwait', 'yyyy-MM-dd HH:mm');
  DriveApp.getFileById(ss().getId()).makeCopy(name, folder);
  var files = [], it = folder.getFiles();
  while (it.hasNext()) files.push(it.next());
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(BACKUP_KEEP).forEach(function (x) { x.setTrashed(true); }); /* في سلة المهملات ٣٠ يومًا قبل الحذف النهائي */
  cleanSessions();
  Logger.log('تمت النسخة الاحتياطية: ' + name + ' · عدد النسخ: ' + Math.min(files.length, BACKUP_KEEP));
}
/* حذف الجلسات المنتهية حتى لا يكبر الجدول */
function cleanSessions() {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var s = sh('Sessions'), v = s.getDataRange().getValues(), keep = [v[0]], t = Date.now();
    for (var i = 1; i < v.length; i++) if (+v[i][2] > t) keep.push(v[i]);
    if (keep.length === v.length) return;
    s.clearContents(); s.getRange(1, 1, keep.length, keep[0].length).setValues(keep);
  } finally { lock.releaseLock(); }
}
function installDailyBackup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'backup') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('backup').timeBased().everyDays(1).atHour(3).inTimezone('Asia/Kuwait').create();
  backup();
  Logger.log('تم تفعيل النسخ الاحتياطي اليومي الساعة ٣ فجرًا بتوقيت الكويت، وأُخذت أول نسخة الآن.');
}

/* لربط زر Google: ضعي معرّف العميل هنا مرة واحدة ثم شغّلي setGoogleClientId */
function setGoogleClientId() {
  var CLIENT_ID = 'ضعي_هنا_معرف_العميل.apps.googleusercontent.com';
  PropertiesService.getScriptProperties().setProperty('GOOGLE_CLIENT_ID', CLIENT_ID);
  Logger.log('تم حفظ معرّف Google: ' + CLIENT_ID);
}

  handle.setup = setup; handle.sheets = function () { return SHEETS; }; handle.hash = hashPw;
  return handle;
};
