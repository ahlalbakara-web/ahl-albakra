/* الحسابات: الدخول والخروج والاتصال بالخادم.
   الخادم: Google Apps Script (backend/Code.gs). الرابط في js/config.js.
   بدون رابط: نسخة تجريبية تعمل على هذا الجهاز فقط (js/demo). */
window.Auth = (() => {
  const C = window.APP_CONFIG || {}, demo = !C.api;
  const TK = 'ahl-albaqarah-staging-token', UK = 'ahl-albaqarah-staging-user';
  const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  let token = ls(TK), user = null;
  try { user = JSON.parse(ls(UK) || 'null'); } catch (e) {}
  const ROLE = { admin: 'مشرفة', teacher: 'معلمة', student: 'طالبة' };
  /* إعدادات الوصول محفوظة لكل حساب على هذا الجهاز */
  const a11yKey = () => 'ab-staging-a11y:' + (user ? user.id : 'guest');
  const a11yGet = () => { try { return JSON.parse(ls(a11yKey()) || '{}'); } catch (e) { return {}; } };
  function a11yApply() { const a = a11yGet(), h = document.documentElement; h.classList.toggle('a11y-large', !!a.large); h.classList.toggle('a11y-contrast', !!a.contrast); h.classList.toggle('a11y-motion', !!a.motion); }
  function a11yForm() {
    const a = a11yGet();
    UI.modal(`<form id="a11yF" class="frm"><h3>إعدادات القراءة والوصول</h3><p class="mute">تُحفظ هذه الإعدادات لحسابك على هذا الجهاز وتظهر في كل مرة تسجلين فيها الدخول.</p>
      <div class="a11y-list">
      <label><input type="checkbox" id="aLarge" ${a.large ? 'checked' : ''}><span>خط كبير<small>تكبير النصوص والآيات والأزرار</small></span></label>
      <label><input type="checkbox" id="aContrast" ${a.contrast ? 'checked' : ''}><span>تباين عالي<small>ألوان وحدود أوضح للقراءة</small></span></label>
      <label><input type="checkbox" id="aMotion" ${a.motion ? 'checked' : ''}><span>تقليل الحركة<small>إيقاف الحركات والانتقالات</small></span></label></div>
      <div class="row"><button class="btn pri">حفظ الإعدادات</button><button type="button" class="btn" id="aCancel">إلغاء</button></div></form>`);
    $('#aCancel').onclick = UI.closeModal;
    $('#a11yF').onsubmit = e => { e.preventDefault(); set(a11yKey(), JSON.stringify({ large: $('#aLarge').checked, contrast: $('#aContrast').checked, motion: $('#aMotion').checked })); a11yApply(); UI.closeModal(); if (window.App) App.toast('تم حفظ إعدادات القراءة'); };
  }
  const waiting = [];

  /* طلبات الكتابة: مؤشر «جارٍ الحفظ» ومسح لوحة محفوظة قديمة حتى لا تظهر إحصائيات قبل الحفظ */
  const WRITES = ['createUser', 'updateUser', 'resetPassword', 'createGroup', 'updateGroup', 'setAttendance', 'addHomework', 'deleteHomework', 'addNote', 'deleteNote', 'addRecord', 'deleteRecord', 'addCert', 'deleteCert', 'resetVerse', 'saveProgress'];
  let savingEl = null, savingN = 0, savingT = null;
  function saving(on) {
    if (!savingEl) { savingEl = document.createElement('div'); savingEl.className = 'saving no-print'; savingEl.setAttribute('role', 'status'); savingEl.textContent = 'جارٍ الحفظ…'; document.body.appendChild(savingEl); }
    savingN = Math.max(0, savingN + (on ? 1 : -1));
    savingEl.classList.toggle('on', savingN > 0);
    /* أمان: المؤشر لا يبقى عالقًا أبدًا لو انتهى طلب دون إشارة إغلاق */
    clearTimeout(savingT);
    if (savingN > 0) savingT = setTimeout(() => { savingN = 0; savingEl.classList.remove('on'); }, 12000);
  }
  function savingClear() { savingN = 0; clearTimeout(savingT); if (savingEl) savingEl.classList.remove('on'); }
  async function call(action, data, opt) {
    const req = Object.assign({ action, token }, data || {});
    const write = WRITES.includes(action);
    const showSaving = write && action !== 'saveProgress'; /* الحفظ التلقائي للتقدم في الخلفية، لا مؤشر له */
    if (showSaving) saving(true);
    let res;
    try {
      if (demo) res = await window.DemoBackend.call(req);
      else {
        const body = JSON.stringify(req);
        const ka = !!(opt && opt.keepalive) && body.length < 60000;
        /* مهلة زمنية: الطلب المعلّق لا يترك الشاشة على «جارٍ التحميل» للأبد */
        const ctl = ka || typeof AbortController === 'undefined' ? null : new AbortController();
        const tm = ctl ? setTimeout(() => ctl.abort(), 25000) : null;
        try {
          /* keepalive يكمل الإرسال بعد إغلاق الصفحة (حده ٦٤ ك.ب) */
          const r = await fetch(C.api, { method: 'POST', body, keepalive: ka, signal: ctl ? ctl.signal : undefined });
          res = await r.json();
        } finally { if (tm) clearTimeout(tm); }
      }
    } catch (e) {
      if (showSaving) saving(false);
      if (e && e.name === 'AbortError') return { ok: false, net: true, timeout: true, error: 'الخادم بطيء ولم يرد في الوقت المناسب. اضغطي إعادة المحاولة.' };
      return { ok: false, net: true, error: 'تعذّر الاتصال بالخادم. تأكدي من الإنترنت ثم حاولي مرة أخرى.' };
    }
    if (write) {
      if (showSaving) saving(false);
      if (res && res.ok) { try { Object.keys(sessionStorage).filter(k => k.startsWith('ab-staging-dash:')).forEach(k => sessionStorage.removeItem(k)); } catch (e) {} }
    }
    if (!res || typeof res !== 'object') return { ok: false, error: 'رد غير متوقع من الخادم.' };
    if (!res.ok && res.code === 'auth' && token) signOut(true, res.error);
    return res;
  }

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (q, r = document) => r.querySelector(q);
  const $$ = (q, r = document) => [...r.querySelectorAll(q)];

  /* ---------- شاشة الدخول ---------- */
  let gateEl = null;
  function gate(msg) {
    document.body.classList.add('gated');
    if (!gateEl) { gateEl = document.createElement('div'); gateEl.className = 'gate'; gateEl.setAttribute('role', 'dialog'); gateEl.setAttribute('aria-modal', 'true'); gateEl.setAttribute('aria-label', 'تسجيل الدخول'); document.body.appendChild(gateEl); }
    gateEl.innerHTML = `
      <form class="gate-box" id="gForm" novalidate>
        <img class="gate-logo" src="../images/logo.jpg" alt="شعار أكاديمية رحلة أهل البقرة">
        <h1>رحلة أهل البقرة</h1>
        <p class="gate-sub">سجّلي دخولك لتكملي رحلتك مع سورة البقرة</p>
        ${demo ? '<p class="gate-demo"><b>نسخة تجريبية:</b> الحسابات والبيانات هنا للتجربة فقط وتُحفظ على هذا الجهاز.</p>' : ''}
        <label class="fld"><span>رقم الموبايل أو اسم المستخدم</span><input class="inp" id="gLogin" autocomplete="username" inputmode="text" dir="ltr" required></label>
        <label class="fld"><span>كلمة المرور</span>
          <span class="pw"><input class="inp" id="gPw" type="password" autocomplete="current-password" dir="ltr" required><button type="button" class="pw-eye" id="gEye" aria-label="إظهار كلمة المرور">إظهار</button></span></label>
        <p class="alert" id="gErr" ${msg ? '' : 'hidden'}>${esc(msg || '')}</p>
        <button class="btn pri big" id="gGo">دخول</button>
        ${C.googleClientId && !demo ? '<div class="gate-or"><span>أو</span></div><div id="gGoogle" class="gate-g"></div>' : ''}
        <p class="gate-help">ليس لديكِ حساب أو نسيتِ كلمة المرور؟ تواصلي مع معلمتك أو مشرفة الأكاديمية.</p>
        ${demo ? `<details class="gate-try"><summary>حسابات للتجربة</summary>
          <div class="gate-acc">
            <button type="button" data-l="admin">المشرفة<small>admin</small></button>
            <button type="button" data-l="teacher1">المعلمة<small>teacher1</small></button>
            <button type="button" data-l="50000001">طالبة برقم الموبايل<small>50000001</small></button>
            <button type="button" data-l="sara">طالبة باسم مستخدم<small>sara</small></button>
          </div><p class="gate-help">كلمة المرور لكل الحسابات التجريبية: <b dir="ltr">1234</b></p>
          <button type="button" class="linkbtn" id="gReset">مسح بيانات التجربة والبدء من جديد</button></details>` : ''}
      </form>`;
    const f = $('#gForm', gateEl), err = $('#gErr', gateEl);
    const fail = m => { err.textContent = m; err.hidden = false; };
    $('#gEye', gateEl).onclick = e => { const i = $('#gPw', gateEl), on = i.type === 'password'; i.type = on ? 'text' : 'password'; e.target.textContent = on ? 'إخفاء' : 'إظهار'; };
    gateEl.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { $('#gLogin', gateEl).value = b.dataset.l; $('#gPw', gateEl).value = '1234'; $('#gPw', gateEl).focus(); });
    const rs = $('#gReset', gateEl); if (rs) rs.onclick = () => { window.DemoBackend.reset(); fail('تم مسح بيانات التجربة.'); };
    f.onsubmit = async e => {
      e.preventDefault();
      const login = $('#gLogin', gateEl).value.trim(), password = $('#gPw', gateEl).value;
      if (!login || !password) return fail('اكتبي رقم الموبايل أو اسم المستخدم وكلمة المرور.');
      const b = $('#gGo', gateEl); b.disabled = true; b.textContent = 'جارٍ الدخول…';
      const r = await call('login', { login, password });
      b.disabled = false; b.textContent = 'دخول';
      if (!r.ok) return fail(r.error);
      done(r);
    };
    if (C.googleClientId && !demo) google_btn(fail);
    setTimeout(() => { const i = $('#gLogin', gateEl); if (i) i.focus(); }, 50);
  }

  function google_btn(fail) {
    const draw = () => {
      try {
        google.accounts.id.initialize({ client_id: C.googleClientId, callback: async resp => {
          const r = await call('google', { idToken: resp.credential });
          if (!r.ok) return fail(r.error);
          done(r);
        } });
        google.accounts.id.renderButton($('#gGoogle', gateEl), { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'ar', width: 300 });
      } catch (e) { $('#gGoogle', gateEl).textContent = 'تعذّر تحميل زر Google.'; }
    };
    if (window.google && google.accounts) return draw();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = draw;
    s.onerror = () => { const g = $('#gGoogle', gateEl); if (g) g.textContent = 'تعذّر تحميل زر Google.'; };
    document.head.appendChild(s);
  }

  function done(r) {
    token = r.token; user = r.user; set(TK, token); set(UK, JSON.stringify(user));
    if (user.mustChange) return firstPw();
    enter();
  }

  /* أول دخول للمشرفة بكلمة المرور المؤقتة: لازم كلمة جديدة */
  function firstPw() {
    gateEl.innerHTML = `<form class="gate-box" id="gNew" novalidate>
      <h1>كلمة مرور جديدة</h1>
      <p class="gate-sub">أهلًا ${esc(user.name)}، اختاري كلمة مرور جديدة لحسابك قبل البدء.</p>
      <label class="fld"><span>كلمة المرور الجديدة</span><input class="inp" id="n1" type="password" autocomplete="new-password" dir="ltr"></label>
      <label class="fld"><span>أعيدي كتابتها</span><input class="inp" id="n2" type="password" autocomplete="new-password" dir="ltr"></label>
      <p class="alert" id="nErr" hidden></p>
      <button class="btn pri big">حفظ ومتابعة</button></form>`;
    $('#gNew', gateEl).onsubmit = async e => {
      e.preventDefault();
      const a = $('#n1', gateEl).value, b = $('#n2', gateEl).value, er = $('#nErr', gateEl);
      const fail = m => { er.textContent = m; er.hidden = false; };
      if (a.length < 6) return fail('اختاري كلمة مرور من ٦ حروف أو أرقام على الأقل.');
      if (a !== b) return fail('الكلمتان غير متطابقتين.');
      const r = await call('changePassword', { password: a });
      if (!r.ok) return fail(r.error);
      user.mustChange = false; set(UK, JSON.stringify(user)); enter();
    };
  }

  /* ---------- الدخول للمنصة ---------- */
  let entered = false;
  function enter() {
    document.body.classList.remove('gated');
    if (gateEl) { gateEl.remove(); gateEl = null; }
    document.body.dataset.role = user.role;
    nav();
    Store.useUser(user.id, user.role);
    if (!entered) { entered = true; waiting.splice(0).forEach(f => f()); }
    if (window.App && App.go) App.go('home');
  }

  function signOut(forced, msg) {
    if (window.UI) UI.stop();
    savingClear();
    if (!forced && token) call('logout');
    token = null; user = null; set(TK, null); set(UK, null);
    delete document.body.dataset.role;
    nav(); Store.useUser(null);
    if (window.UI) UI.closeModal();
    gate(forced ? msg : '');
  }

  /* القائمة حسب الحساب:
     الطالبة: الرئيسية + التعلم + قيّمي نفسك + حلقتي.
     المعلمة: لوحتي + حلقاتي + الشهادات، والمادة العلمية للاطلاع فقط.
     المشرفة: لوحة الإدارة + الإدارة + الحلقات + التقارير + الشهادات، والمادة العلمية للاطلاع فقط. */
  const HOME_T = { student: 'الرئيسية', teacher: 'لوحتي', admin: 'لوحة الإدارة' };
  const LINKS = {
    student: [['halaqa', 'حلقتي', 'users']],
    teacher: [['teach', 'حلقاتي', 'users'], ['certs', 'الشهادات', 'award']],
    admin: [['admin', 'الإدارة', 'shield'], ['teach', 'الحلقات', 'users'], ['reports', 'التقارير', 'chart'], ['certs', 'الشهادات', 'award']]
  };
  function nav() { a11yApply();
    document.querySelectorAll('.acc-nav').forEach(n => n.remove());
    const sn = $('.side-nav'), role = user ? user.role : 'student', staff = !!user && role !== 'student';
    document.body.classList.toggle('staff', staff);
    const home = $('[data-nav=home] span:last-child', sn); if (home) home.textContent = HOME_T[role] || 'الرئيسية';
    const hs = $$('.side-h.learn-h', sn);
    if (hs[0]) hs[0].textContent = staff ? '' : 'تعلّمي';
    if (hs[1]) hs[1].textContent = staff ? '' : 'قيّمي نفسك';
    if (!user) return;
    if (staff) $('[data-nav=rubs]', sn).insertAdjacentHTML('beforebegin', '<p class="side-h d-only acc-nav">المادة العلمية (للاطلاع)</p>');
    const ic = k => window.UI ? UI.icon(k) : '';
    const links = LINKS[role] || [];
    /* شريط الموبايل السفلي: ٤ أقسام فقط لكل دور */
    const mob = role === 'teacher' ? [['teach', 'حلقاتي', 'users'], ['certs', 'الشهادات', 'award']]
      : role === 'admin' ? [['admin', 'الإدارة', 'shield'], ['teach', 'الحلقات', 'users']] : [];
    const html = `<p class="side-h d-only acc-nav">${staff ? 'عملي' : 'حسابي'}</p>` +
      links.map(([v, t, i]) => `<a href="#${v}" data-nav="${v}" class="d-only acc-nav"><span class="ic">${ic(i)}</span><span>${t}</span></a>`).join('') +
      (staff
        ? mob.map(([v, t, i]) => `<a href="#${v}" data-nav="${v}" class="m-only acc-nav"><span class="ic">${ic(i)}</span><span>${t}</span></a>`).join('') +
          `<button type="button" class="m-only acc-nav navbtn" data-acc="menu"><span class="ic">${ic('users')}</span><span>حسابي</span></button>`
        : `<a href="#halaqa" data-nav="halaqa" class="m-only acc-nav"><span class="ic">${ic('users')}</span><span>حسابي</span></a>`);
    const anchor = staff ? $('[data-nav=home]', sn) : $('.fbside', sn);
    anchor.insertAdjacentHTML(staff ? 'afterend' : 'beforebegin', html);
    /* اسم المستخدمة ودورها تحت اسم المنصة مباشرة، وتحته تسجيل الخروج */
    $('.side .brand').insertAdjacentHTML('afterend', `<div class="me-box d-only acc-nav"><b>${esc(user.name)}</b><small>${ROLE[user.role] || ''}</small>
        <button type="button" class="me-out" data-acc="out">تسجيل الخروج</button>
        <button type="button" class="linkbtn" data-acc="a11y">إعدادات القراءة والوصول</button><button type="button" class="linkbtn" data-acc="pw">تغيير كلمة المرور</button></div>`);
  }

  /* شريط أعلى صفحات الحساب (مهم على الموبايل) */
  const bar = () => user ? `<div class="me-bar"><span>أهلًا، <b>${esc(user.name)}</b> <small>· ${ROLE[user.role] || ''}${demo ? ' · نسخة تجريبية' : ''}</small></span>
    <span class="me-act"><button type="button" class="btn sm" data-acc="a11y">إعدادات القراءة</button><button type="button" class="btn sm" data-acc="pw">تغيير كلمة المرور</button><button type="button" class="btn sm" data-acc="out">خروج</button></span></div>` : '';

  /* حسابي على الموبايل (للمعلمة والمشرفة): كل ما يخص الحساب في مكان واحد */
  function accountMenu() {
    if (!user) return;
    UI.modal(`<div class="frm"><h3>حسابي</h3><p class="mute" style="margin:0">${esc(user.name)} · ${ROLE[user.role] || ''}</p>
      <button type="button" class="btn" data-acc="a11y">إعدادات القراءة والوصول</button>
      <button type="button" class="btn" data-acc="pw">تغيير كلمة المرور</button>
      <button type="button" class="btn" data-acc="material">المادة العلمية (للاطلاع)</button>
      <button type="button" class="btn danger" data-acc="out">تسجيل الخروج</button></div>`);
  }
  function changePw() {
    UI.modal(`<form id="cpw" class="frm" novalidate><h3>تغيير كلمة المرور</h3>
      <label class="fld"><span>كلمة المرور الحالية</span><input class="inp" id="c0" type="password" autocomplete="current-password" dir="ltr"></label>
      <label class="fld"><span>كلمة المرور الجديدة</span><input class="inp" id="c1" type="password" autocomplete="new-password" dir="ltr"></label>
      <label class="fld"><span>أعيدي كتابتها</span><input class="inp" id="c2" type="password" autocomplete="new-password" dir="ltr"></label>
      <p class="alert" id="cErr" hidden></p>
      <div class="row"><button class="btn pri">حفظ</button></div></form>`);
    $('#cpw').onsubmit = async e => {
      e.preventDefault();
      const er = $('#cErr'), fail = m => { er.textContent = m; er.hidden = false; };
      const a = $('#c1').value;
      if (a.length < 8) return fail('اختاري كلمة مرور من ٨ حروف أو أرقام على الأقل.');
      if (a !== $('#c2').value) return fail('الكلمتان غير متطابقتين.');
      const r = await call('changePassword', { old: $('#c0').value, password: a });
      if (!r.ok) return fail(r.error);
      $('#modalBody').innerHTML = '<h3>تم تغيير كلمة المرور</h3><p>استخدمي الكلمة الجديدة في المرة القادمة.</p><button class="btn pri" id="cOk">تم</button>';
      $('#cOk').onclick = UI.closeModal;
    };
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-acc]'); if (!b) return;
    e.preventDefault();
    if (b.dataset.acc === 'out') signOut(false);
    else if (b.dataset.acc === 'a11y') a11yForm();
    else if (b.dataset.acc === 'material') { UI.closeModal(); if (window.App) App.go('hifz'); }
    else if (b.dataset.acc === 'menu') accountMenu();
    else changePw();
  });

  function start() {
    if (token && user) {
      enter();
      /* تحديث بيانات الحساب في الخلفية (لو أُوقف الحساب أو تغيّر الدور) */
      call('me').then(r => { if (r.ok) { const role = user && user.role; user = r.user; set(UK, JSON.stringify(user)); if (role !== user.role) { document.body.dataset.role = user.role; nav(); Store.useUser(user.id, user.role); if (window.App) App.go('home'); } call('touch'); } });
    } else gate();
  }

  return {
    demo, call, start, ROLE,
    get user() { return user; },
    bar,
    ready(f) { entered ? f() : waiting.push(f); }
  };
})();
