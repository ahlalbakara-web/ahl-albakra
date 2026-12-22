/* طبقة حفظ التقدم — منفصلة عن الواجهة.
   لكل طالبة نسخة على جهازها (localStorage) ونسخة في حسابها على الخادم (Google Sheets عبر Auth.call).
   أول دخول: التقدم المحفوظ على الجهاز قبل الحسابات ينتقل لحسابها تلقائيًا. */
window.Store = (() => {
  const KEY = 'ahl-albaqarah-staging-progress-v1';
  const blank = () => ({ verses: {}, pages: {}, rubs: {}, mistakes: [], quizzes: [], _t: 0 });
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const hasAny = d => !!d && (Object.keys(d.verses || {}).length > 0 || (d.quizzes || []).length > 0);
  let data = blank(), user = null, timer = null, dirty = false, preview = false;

  const local = () => { try { localStorage.setItem(user ? KEY + ':' + user : KEY, JSON.stringify(data)); } catch (e) {} };
  function write() {
    if (preview) return; /* المعلمة والمشرفة: اطلاع فقط، لا يُحفظ تقدم */
    data._t = Date.now(); local();
    if (user) { dirty = true; clearTimeout(timer); timer = setTimeout(push, 5000); }
  }
  /* إرسال نسخة التقدم للحساب (بعد ٥ ثوانٍ من آخر نشاط، أو فور إغلاق الصفحة) */
  async function push(final) {
    if (!user || !window.Auth) return;
    clearTimeout(timer);
    const who = user;
    const r = await Auth.call('saveProgress', { data, summary: summary() }, { keepalive: !!final });
    if (who !== user) return;
    dirty = !r.ok;
    /* جهاز آخر حفظ نسخة أحدث: نأخذها */
    if (r.ok && r.stale && r.data) { data = Object.assign(blank(), r.data); local(); document.dispatchEvent(new Event('store:loaded')); }
  }
  addEventListener('online', () => { if (dirty) push(); });
  addEventListener('pagehide', () => { if (dirty) push(true); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && dirty) push(true); });

  /* ملخص التقدم الذي تراه المعلمة (يُحسب من سجل الطالبة نفسه فقط) */
  function summary() {
    const S = { saved: 0, master: 0, review: 0, doing: 0, total: 0, rubs: [], quizzes: (data.quizzes || []).slice(0, 5), last: '' };
    (window.BAQ ? BAQ.rubs : []).forEach(r => {
      let d = 0, m = 0, rv = 0, st = false;
      for (let n = r.from; n <= r.to; n++) {
        const x = status(n); S.total++;
        if (x !== 'new') st = true;
        if (x === 'saved' || x === 'master') d++;
        if (x === 'master') m++;
        if (x === 'review') rv++;
        if (x === 'doing') S.doing++;
      }
      S.saved += d; S.master += m; S.review += rv;
      if (st) S.rubs.push({ id: r.id, done: d, master: m, review: rv, total: r.to - r.from + 1 });
    });
    Object.values(data.verses).forEach(v => { if (v.last && v.last > S.last) S.last = v.last; });
    (data.quizzes || []).forEach(q => { if (q.date && q.date > S.last) S.last = q.date; });
    return S;
  }

  /* تبديل الحساب على هذا الجهاز */
  async function useUser(id, role) {
    clearTimeout(timer); if (dirty && user && !preview) await push();
    preview = !!id && !!role && role !== 'student';
    if (preview) { user = null; dirty = false; data = blank(); document.dispatchEvent(new Event('store:loaded')); return; }
    user = id || null; dirty = false;
    let mine = user ? read(KEY + ':' + user) : null;
    if (user && !mine) {
      const old = read(KEY); /* تقدم قديم على الجهاز من قبل الحسابات: ينتقل لأول حساب يدخل */
      if (hasAny(old)) { mine = old; mine._t = mine._t || Date.now(); }
      try { localStorage.removeItem(KEY); } catch (e) {}
    }
    data = Object.assign(blank(), mine || {});
    if (user) local();
    document.dispatchEvent(new Event('store:loaded'));
    if (!user || !window.Auth) return;
    const r = await Auth.call('loadProgress');
    if (!r.ok || user !== id) return;
    const remote = r.data;
    if (remote && (+remote._t || 0) > (+data._t || 0)) { data = Object.assign(blank(), remote); local(); document.dispatchEvent(new Event('store:loaded')); }
    else if (hasAny(data) && (!remote || (+data._t || 0) > (+remote._t || 0))) { dirty = true; push(); }
  }

  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const v = n => (data.verses[n] ||= { reps: 0, seen: 0, passes: [], fails: 0, last: null, lastOk: null, flag: false, reviews: 0 });

  /* حالة الآية: لا تعتمد على زر «تم الحفظ»، بل على نتائج الاختبارات
     متقنة = نجحت في يومين مختلفين على الأقل وآخر نتيجة نجاح
     محفوظة = نجحت مرة وآخر نتيجة نجاح
     تحتاج مراجعة = آخر نتيجة خطأ أو علّمتها الطالبة للمراجعة
     قيد الحفظ = بدأت التكرار أو الإخفاء */
  function status(n) {
    const r = data.verses[n];
    if (!r) return 'new';
    if (r.flag || r.lastOk === false) return 'review';
    const days = new Set(r.passes).size;
    if (days >= 2) return 'master';
    if (days >= 1) return 'saved';
    if (r.reps || r.seen) return 'doing';
    return 'new';
  }

  return {
    get: () => data,
    get preview() { return preview; },
    useUser, summary,
    verse: n => v(n),
    status,
    rep(n) { v(n).reps++; v(n).last = today(); write(); },
    seen(n) { v(n).seen++; v(n).last = today(); write(); },
    flag(n, on) { v(n).flag = on; write(); },
    result(ns, ok, item) {
      ns.forEach(n => {
        const r = v(n); r.lastOk = ok; r.last = today(); r.reviews++;
        if (ok) { if (!r.first) r.first = r.passes[0] || today(); /* تاريخ أول نجاح: للتقارير */ if (!r.passes.includes(today())) r.passes.push(today()); r.passes = r.passes.slice(-6); r.flag = false; } else r.fails++;
      });
      if (!ok && item) { data.mistakes = data.mistakes.filter(m => m.id !== item.id); data.mistakes.unshift(Object.assign({ date: today() }, item)); data.mistakes = data.mistakes.slice(0, 60); }
      if (ok && item) data.mistakes = data.mistakes.filter(m => m.id !== item.id);
      write();
    },
    quiz(rec) { data.quizzes.unshift(Object.assign({ date: today() }, rec)); data.quizzes = data.quizzes.slice(0, 100); write(); },
    page(n, st) { data.pages[n] = { st, date: today() }; write(); },
    rub(n, st) { data.rubs[n] = { st, date: today() }; write(); },
    clearMistake(id) { data.mistakes = data.mistakes.filter(m => m.id !== id); write(); },
    /* إعادة ضبط حالة آية واحدة (تصحيح احتساب خاطئ) دون المساس بباقي التقدم */
    resetVerse(n) { delete data.verses[n]; write(); },
    reset() { data = blank(); write(); }
  };
})();
