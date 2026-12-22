/* نسخة تجريبية: تشغّل نفس كود الخادم (backend/Code.gs) داخل المتصفح،
   وتحفظ «الجدول» في ذاكرة هذا الجهاز فقط. تُستخدم فقط إذا لم يُضبط رابط الخادم في js/config.js */
window.DemoBackend = (() => {
  if ((window.APP_CONFIG || {}).api) return null; /* الخادم الحقيقي مضبوط: لا نسخة تجريبية */
  const DB = 'ahl-albaqarah-staging-demo-db';
  let db = {};
  try { db = JSON.parse(localStorage.getItem(DB) || '{}'); } catch (e) { db = {}; }
  const save = () => { try { localStorage.setItem(DB, JSON.stringify(db)); } catch (e) {} };
  /* الخلية التي تبدأ بـ ' تُحفظ نصًا كما في Google Sheets */
  const cell = v => typeof v === 'string' && v[0] === "'" ? v.slice(1) : v;

  function Sheet(name) {
    const d = () => db[name];
    return {
      appendRow(r) { d().push(r.map(cell)); save(); },
      setFrozenRows() {},
      getLastRow() { return d().length; },
      getDataRange() { return { getValues: () => d().map(r => r.slice()) }; },
      getRange(r, c, nr, nc) { nr = nr || 1; nc = nc || 1; return {
        getValues: () => d().slice(r - 1, r - 1 + nr).map(row => Array.from({ length: nc }, (_, j) => row[c - 1 + j] === undefined ? '' : row[c - 1 + j])),
        createTextFinder(t) { const f = { matchEntireCell: () => f, findNext: () => { for (let i = r - 1; i < Math.min(d().length, r - 1 + nr); i++) for (let j = c - 1; j < c - 1 + nc; j++) if (String(d()[i][j]) === String(t)) return { getRow: () => i + 1 }; return null; } }; return f; },
        setValue(x) { d()[r - 1][c - 1] = cell(x); save(); }, setValues(v) { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) d()[r - 1 + i][c - 1 + j] = cell(v[i][j]); save(); } }; },
      deleteRow(r) { d().splice(r - 1, 1); save(); }
    };
  }
  const book = {
    getSheetByName: n => db[n] ? Sheet(n) : null,
    insertSheet: n => { db[n] = []; save(); return Sheet(n); },
    getSheets: () => Object.keys(db).map(Sheet),
    deleteSheet() {}
  };

  /* SHA-256 متزامن (مثل Utilities.computeDigest) */
  function sha256(str) {
    const m = new TextEncoder().encode(str), K = [], H = [1779033703, -1150833019, 1013904242, -1521486534, 1359893119, -1694144372, 528734635, 1541459225];
    for (let i = 0, c = 2; i < 64; c++) { let p = true; for (let d = 2; d * d <= c; d++) if (c % d === 0) { p = false; break; } if (p) K[i++] = (Math.pow(c, 1 / 3) % 1) * 4294967296 | 0; }
    const l = m.length, n = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(n); b.set(m); b[l] = 128;
    const bits = l * 8; for (let i = 0; i < 4; i++) b[n - 1 - i] = (bits >>> (8 * i)) & 255;
    const w = new Int32Array(64);
    for (let o = 0; o < n; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = b[o + i * 4] << 24 | b[o + i * 4 + 1] << 16 | b[o + i * 4 + 2] << 8 | b[o + i * 4 + 3];
      for (let i = 16; i < 64; i++) { const a = w[i - 15], c = w[i - 2]; w[i] = (((a >>> 7 | a << 25) ^ (a >>> 18 | a << 14) ^ a >>> 3) + w[i - 7] + ((c >>> 17 | c << 15) ^ (c >>> 19 | c << 13) ^ c >>> 10) + w[i - 16]) | 0; }
      let [A, B, C, D, E, F, G, Hh] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (Hh + ((E >>> 6 | E << 26) ^ (E >>> 11 | E << 21) ^ (E >>> 25 | E << 7)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) | 0;
        const t2 = (((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + ((A & B) ^ (A & C) ^ (B & C))) | 0;
        Hh = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0;
      }
      H[0] = H[0] + A | 0; H[1] = H[1] + B | 0; H[2] = H[2] + C | 0; H[3] = H[3] + D | 0; H[4] = H[4] + E | 0; H[5] = H[5] + F | 0; H[6] = H[6] + G | 0; H[7] = H[7] + Hh | 0;
    }
    const out = []; H.forEach(h => { for (let i = 3; i >= 0; i--) { const x = (h >>> (8 * i)) & 255; out.push(x > 127 ? x - 256 : x); } });
    return out;
  }

  const cache = {};
  const env = {
    SpreadsheetApp: { getActive: () => book },
    Utilities: {
      getUuid: () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); })),
      computeDigest: (alg, s) => sha256(s),
      DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8' },
      formatDate: d => d.toISOString().slice(0, 10)
    },
    CacheService: { getScriptCache: () => ({
      get: k => { const x = cache[k]; return x && x.t > Date.now() ? x.v : null; },
      put: (k, v, s) => { cache[k] = { v, t: Date.now() + s * 1000 }; },
      remove: k => { delete cache[k]; }
    }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {} }) },
    UrlFetchApp: { fetch() { throw new Error('غير متاح في النسخة التجريبية'); } },
    ContentService: { createTextOutput: s => ({ setMimeType: () => s }), MimeType: { JSON: 'json' } },
    Logger: { log: () => {} }
  };
  const handle = window.GAS_BACKEND(env);

  /* حسابات تجريبية بلا أي تقدم أو حضور: كل الأرقام في اللوحات تأتي مما تفعلينه أنتِ أثناء التجربة */
  function seed() {
    if (db.Users && db.Users.length > 1) return;
    db = {}; handle.setup();
    const S = handle.sheets(), u = db.Users[1];
    u[3] = 'admin'; u[2] = 'المشرفة (تجريبي)'; u[10] = false;
    const salt = env.Utilities.getUuid(); u[8] = salt; u[9] = handle.hash('1234', salt); save();
    const admin = { id: u[0], role: 'admin', name: u[2] };
    const mk = (o, pw) => { const s = env.Utilities.getUuid(); const r = Object.assign({ phone: '', username: '', email: '', groupId: '', active: true, salt: s, hash: handle.hash(pw, s), mustChange: false, createdBy: admin.id, createdAt: new Date().toISOString(), lastLogin: '' }, o); db.Users.push(S.Users.map(k => cell(r[k] === undefined ? '' : r[k]))); save(); return r; };
    const t = mk({ id: 'u_demo_t1', role: 'teacher', name: 'أ. فاطمة (تجريبي)', username: 'teacher1' }, '1234');
    const g1 = { id: 'g_demo_1', name: 'حلقة الفجر (تجريبية)', teacherId: t.id, active: true, createdAt: new Date().toISOString() };
    const g2 = { id: 'g_demo_2', name: 'حلقة المساء (تجريبية)', teacherId: t.id, active: true, createdAt: new Date().toISOString() };
    [g1, g2].forEach(g => db.Groups.push(S.Groups.map(k => g[k])));
    mk({ id: 'u_demo_s1', role: 'student', name: 'مريم (تجريبي)', phone: '50000001', groupId: g1.id }, '1234');
    mk({ id: 'u_demo_s2', role: 'student', name: 'سارة (تجريبي)', username: 'sara', groupId: g1.id }, '1234');
    mk({ id: 'u_demo_s3', role: 'student', name: 'هدى (تجريبي)', username: 'huda', groupId: g2.id }, '1234');
    save();
  }
  seed();

  return {
    demo: true,
    call: req => new Promise(res => setTimeout(() => res(JSON.parse(JSON.stringify(handle(req)))), 120)),
    reset() { localStorage.removeItem(DB); db = {}; seed(); }
  };
})();
