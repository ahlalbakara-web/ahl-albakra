/* التطبيق: اختيار الربع، والتوجيه بين الأقسام، وربط البيانات بالواجهة */
{
  const { $, $$, ar, pct, esc } = UI;
  const ALL = window.BAQ_VERSES, IDX = window.BAQ, CONTENT = window.RUB_CONTENT || {};
  const ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
    'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرون'];
  const PREF = 'ahl-albaqarah-rub';

  /* يبني بيانات ربع: حدوده وصفحاته (مقصوصة على آياته) ومادة التثبيت إن وُجدت */
  function makeRub(id) {
    const r = IDX.rubs[id - 1], c = CONTENT[id] || null;
    const pages = IDX.pages.filter(p => p.to >= r.from && p.from <= r.to).map(p => {
      const from = Math.max(p.from, r.from), to = Math.min(p.to, r.to);
      let note = '';
      if (p.from < r.from) note = `أول هذه الصفحة (${p.from === r.from - 1 ? 'الآية ' + ar(p.from) : 'الآيات ' + UI.rng(p.from, r.from - 1)}) من الربع السابق؛ يبدأ هذا الربع بعد علامة نهاية الربع بالآية ${ar(r.from)}.`;
      if (p.to > r.to) note = `من هذه الصفحة ${from === to ? 'الآية ' + ar(from) + ' فقط تتبع' : 'الآيات ' + UI.rng(from, to) + ' تتبع'} هذا الربع؛ ينتهي الربع عند علامة نهاية الربع، ويبدأ بعدها الربع ${ORD[id] || ''}.`;
      return { n: p.n, img: p.img, from, to, pFrom: p.from, pTo: p.to, note };
    });
    if (r.cont) pages[pages.length - 1].note = r.cont + '، فلا تظهر له علامة نهاية في سورة البقرة.';
    const hizbC = Object.values(CONTENT).find(x => x.hizbKey && IDX.rubs[x.id - 1].hizb === r.hizb);
    return Object.assign({}, r, {
      title: `الربع ${ORD[id - 1]} من سورة البقرة`,
      ord: ORD[id - 1],
      nick: c ? c.nick : '',
      opening: ALL[r.from - 1].w.slice(0, 3).join(' '),
      pages, hasContent: !!c,
      units: c ? c.units : [], map: c ? c.map : null, linkQs: c ? c.linkQs : [],
      hizbKey: hizbC ? hizbC.hizbKey : null
    });
  }

  let R;
  const remember = id => { try { localStorage.setItem(PREF, id); } catch (e) {} document.dispatchEvent(new CustomEvent('rub:change', { detail: id })); };
  window.App = {
    ORD, all: ALL, index: IDX,
    get rub() { return R; },
    get verses() { return ALL.slice(R.from - 1, R.to); },
    verse: n => ALL[n - 1],
    text: n => ALL[n - 1].w.join(' '),
    inRub: n => n >= R.from && n <= R.to,
    unitsFor: n => R.units.filter(u => u.v.includes(n)),
    unit: id => R.units.find(u => u.id === id),
    pageOf: n => { const p = IDX.pages.find(x => n >= x.from && n <= x.to); return p && (R.pages.find(x => x.n === p.n) || p); },
    rubOf: n => IDX.rubs.find(r => n >= r.from && n <= r.to).id,
    content: id => CONTENT[id] || null,
    params: {},
    setRub(id, view, params) {
      id = Math.min(20, Math.max(1, +id || 1));
      R = makeRub(id); remember(id);
      App.go(view || (location.hash || '#home').slice(1), params);
    },
    go(view, params) {
      App.params = params || {};
      if (params && params.page && !R.pages.some(x => x.n === params.page)) { const pg = IDX.pages.find(x => x.n === params.page); if (pg) { R = makeRub(App.rubOf(Math.max(pg.from, pg.to))); remember(R.id); } }
      if (params && params.verse && !App.inRub(params.verse)) { R = makeRub(App.rubOf(params.verse)); remember(R.id); }
      if (location.hash !== '#' + view) location.hash = view; else render();
      App.top();
    },
    refresh() { header(); },
    /* بعد أي تنقّل يغيّر المحتوى: العودة لأول الصفحة */
    top() { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); },
    rubStatus(id) {
      const r = id ? IDX.rubs[id - 1] : R;
      const s = []; for (let n = r.from; n <= r.to; n++) s.push(Store.status(n));
      const total = s.length;
      const done = s.filter(x => x === 'saved' || x === 'master').length;
      const master = s.filter(x => x === 'master').length;
      const started = s.some(x => x !== 'new');
      let auto = 'لم يبدأ';
      if (started) auto = 'قيد الحفظ';
      if (s.includes('review')) auto = 'يحتاج إلى مراجعة';
      if (done === total) auto = 'محفوظ';
      return { s, total, done, master, started, pct: Math.round(done / total * 100), auto };
    }
  };

  window.Views = window.Views || {};

  /* أسماء الأقسام لمسار «أنتِ هنا» */
  const NAMES = { home: 'الرئيسية', rubs: 'أرباع السورة', hifz: 'الحفظ', ikhfa: 'إخفاء الكلمات', tathbeet: 'التثبيت والتربيط', map: 'الخريطة الذهنية', tafsir: 'التفسير', quiz: 'الاختبارات', review: 'المراجعة والتقدم', halaqa: 'حلقتي', teach: 'الحلقات', admin: 'الإدارة', certs: 'الشهادات', reports: 'تقارير الحلقات' };
  const ACC = ['halaqa', 'teach', 'admin', 'certs', 'reports'];
  App.NAMES = NAMES;
  let crumbExtra = '';
  /* يضيف القسم تفصيلًا للمسار، مثل «صفحة ٦» */
  App.crumb = t => { crumbExtra = t || ''; header(); };

  /* آخر موضع للطالبة لزر «أكملي من حيث توقفتِ» */
  const LAST = 'ahl-albaqarah-last';
  App.last = () => { try { return JSON.parse(localStorage.getItem(LAST) || 'null'); } catch (e) { return null; } };
  App.remember = o => { try { localStorage.setItem(LAST, JSON.stringify(Object.assign(App.last() || {}, o, { rub: R.id, t: Date.now() }))); } catch (e) {} };

  /* شريط السياق: المسار، والإنجاز، والربع */
  function header() {
    const r = App.rubStatus(), view = document.body.dataset.view || 'home';
    const sel = $('#rubSelect'); sel.value = R.id; if (sel._dd) sel._dd.sync();
    const ps = $('#pageSelect'), lp = App.last(), curPage = view === 'hifz' && lp && lp.level === 'page' && R.pages.some(x => x.n === lp.page) ? lp.page : R.pages[0].n;
    ps.value = curPage; if (ps._dd) ps._dd.sync();
    $('#rubPrev').disabled = R.id === 1; $('#rubNext').disabled = R.id === IDX.rubs.length;
    $('#pagePrev').disabled = curPage <= IDX.pages[0].n; $('#pageNext').disabled = curPage >= IDX.pages[IDX.pages.length - 1].n;
    $('#ring').style.setProperty('--p', r.pct);
    /* أقسام تعتمد على مادة التثبيت: باهتة ومكتوب عليها «قريبًا» حتى تُرفع مادة الربع */
    $$('[data-nav=tathbeet],[data-nav=map],#tabs [data-v=tathbeet],#tabs [data-v=map]').forEach(a => { a.classList.toggle('nc', !R.hasContent); if (R.hasContent) a.removeAttribute('aria-disabled'); else a.setAttribute('aria-disabled', 'true'); });
    $('#ringTxt').innerHTML = pct(r.pct);
    $('#pill').title = r.started ? `${ar(r.done)} من ${ar(r.total)} آية محفوظة بالاختبار · ${ar(r.master)} متقنة` : 'لم تبدئي هذا الربع بعد';
    const role = window.Auth && Auth.user ? Auth.user.role : 'student';
    const parts = [['#home', { teacher: 'لوحتي', admin: 'لوحة الإدارة' }[role] || 'الرئيسية']];
    if (view === 'rubs') parts.push([null, NAMES.rubs]);
    else if (ACC.includes(view)) parts.push([null, view === 'teach' && Auth.user && Auth.user.role === 'teacher' ? 'حلقاتي' : NAMES[view]]);
    else if (view !== 'home') { parts.push(['#rubs', 'الربع ' + R.ord]); if (crumbExtra) parts.push([null, crumbExtra]); }
    $('#crumbs').innerHTML = parts.map(([h, t], i) => h && i < parts.length - 1 ? `<a href="${h}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`).join('<i>‹</i>');
  }

  function render() {
    const view = (location.hash || '#home').slice(1);
    const fn = Views[view] ? view : 'home';
    crumbExtra = '';
    if (!['home', 'rubs'].concat(ACC).includes(fn)) App.remember({ view: fn });
    $$('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === fn));
    $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav.split(' ').includes(fn)));
    const on = $('#tabs a.on'); if (on) { const sc = $('#tabs'); sc.scrollLeft = on.offsetLeft - sc.clientWidth / 2 + on.clientWidth / 2; }
    document.body.dataset.view = fn;
    /* التنقل داخل المنصة لا يوقف التلاوة: المشغل عالمي ويبقى يعمل (زر الإنهاء في المشغل الصغير) */
    const el = $('#view');
    el.innerHTML = ''; delete el.dataset.tk; /* أي تحميل قديم لم يكتمل لا يكتب فوق الصفحة الجديدة */
    document.body.classList.remove('pagelv');
    Views[fn](el, App.params);
    App.params = {};
    /* المعلمة والمشرفة: المادة العلمية للاطلاع فقط */
    if (window.Store && Store.preview && !['home'].concat(ACC).includes(fn)) el.insertAdjacentHTML('afterbegin', '<p class="preview-note">' + UI.icon('eyeoff') + '<span><b>وضع الاطلاع:</b> تتصفحين المادة كما تراها الطالبة، ولا يُحفظ لكِ تقدم أو نتائج.</span></p>');
    header();
    UI.enhance(el);
    App.top();
  }

  /* قائمة الأرباع العشرين */
  $('#rubSelect').innerHTML = IDX.rubs.map(r => `<option value="${r.id}">الربع ${ORD[r.id - 1]} (${ar(r.from)}–${ar(r.to)})</option>`).join('');
  /* آخر اختيار صريح للطالبة في كل طريقة؛ قبل أن تختار يكون الافتراضي الربع الأول أو الصفحة الأولى (٢) */
  const PICK = 'ahl-albaqarah-pick';
  const pick = () => { try { return JSON.parse(localStorage.getItem(PICK) || '{}'); } catch (e) { return {}; } };
  const savePick = o => { try { localStorage.setItem(PICK, JSON.stringify(Object.assign(pick(), o))); } catch (e) {} };
  $('#rubSelect').onchange = e => { savePick({ rub: +e.target.value }); App.setRub(+e.target.value); };
  /* الاختيار حسب الصفحة (الوجه): يفتح الصفحة في الحفظ بالصفحة وينتقل لربعها تلقائيًا */
  $('#pageSelect').innerHTML = IDX.pages.map(p => `<option value="${p.n}">صفحة ${ar(p.n)} · الآيات ${ar(p.from)}–${ar(p.to)}</option>`).join('');
  $('#pageSelect').onchange = e => { savePick({ page: +e.target.value }); App.go('hifz', { page: +e.target.value }); };
  /* أسهم السابق والتالي بجانب القائمتين */
  const stepRub = d => { const id = R.id + d; if (id < 1 || id > IDX.rubs.length) return; savePick({ rub: id }); App.setRub(id); };
  const stepPage = d => { const n = +$('#pageSelect').value + d; if (!IDX.pages.some(p => p.n === n)) return; savePick({ page: n }); App.go('hifz', { page: n }); };
  $('#rubPrev').onclick = () => stepRub(-1); $('#rubNext').onclick = () => stepRub(1);
  $('#pagePrev').onclick = () => stepPage(-1); $('#pageNext').onclick = () => stepPage(1);
  const BY = 'ahl-albaqarah-by';
  const setBy = by => {
    $$('.by button').forEach(b => b.classList.toggle('on', b.dataset.by === by));
    $('#rubWrap').hidden = by !== 'rub'; $('#pageWrap').hidden = by !== 'page';
    try { localStorage.setItem(BY, by); } catch (e) {}
  };
  $$('.by button').forEach(b => b.onclick = () => {
    /* الاختيار الافتراضي دائمًا: الربع الأول أو الصفحة الأولى (٢) حتى تختار الطالبة غيرهما */
    const by = b.dataset.by; setBy(by);
    if (by === 'rub') { savePick({ rub: 1 }); App.setRub(1, 'home'); }
    else { savePick({ page: IDX.pages[0].n }); App.go('hifz', { page: IDX.pages[0].n }); }
  });
  let by0 = 'rub'; try { by0 = localStorage.getItem(BY) || 'rub'; } catch (e) {}
  setBy(by0);
  UI.enhance(document.querySelector('.ctx'));

  let start = 1;
  try { start = +localStorage.getItem(PREF) || 1; } catch (e) {}
  R = makeRub(start);
  document.dispatchEvent(new CustomEvent('rub:change', { detail: R.id }));

  window.addEventListener('hashchange', render);

  /* زر «لأعلى» يظهر بعد النزول في الصفحات الطويلة */
  const up = document.createElement('button');
  up.className = 'totop'; up.type = 'button'; up.hidden = true;
  up.setAttribute('aria-label', 'العودة لأعلى الصفحة'); up.title = 'العودة لأعلى الصفحة';
  up.innerHTML = `${UI.icon('chev')}<span>لأعلى</span>`;
  up.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  document.body.appendChild(up);
  const upChk = () => { up.hidden = window.scrollY < Math.max(500, innerHeight * .8); };
  window.addEventListener('scroll', upChk, { passive: true });
  document.addEventListener('store:loaded', render);
  $('#modalX').addEventListener('click', UI.closeModal);
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') UI.closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') UI.closeModal(); });
  /* اختصارات لوحة المفاتيح: الأسهم للتالي والسابق (اتجاه عربي)، والمسافة للتلاوة */
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || !$('#modal').hidden || document.querySelector('.tour')) return;
    const t = e.target, tag = t.tagName;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || t.isContentEditable || t.closest('.dd')) return;
    const press = ids => { const b = ids.map(i => $(i)).find(x => x && !x.disabled); if (b) { e.preventDefault(); b.click(); } };
    if (e.key === 'ArrowLeft') press(['#next', '#pgNext', '#hNext']);
    else if (e.key === 'ArrowRight') press(['#prev', '#pgPrev', '#hPrev']);
    else if (e.key === ' ' && !['BUTTON', 'A'].includes(tag)) {
      if (UI.playing()) { e.preventDefault(); UI.toggle(); } else press(['#listen', '#pPlay']);
    }
  });
  /* رسالة قصيرة تختفي وحدها */
  const toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl);
  let toastT; App.toast = m => { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2200); };
  /* المنصة تفتح دائمًا على الرئيسية، أيًّا كان الرابط أو آخر قسم */
  if (location.hash && location.hash !== '#home') history.replaceState(null, '', location.pathname + location.search + '#home');
  render();
  if (window.Tour) { Auth.ready(() => Tour.auto()); $('#tourBtn').onclick = Tour.start; }
  Auth.start();
}

/* تثبيت المنصة كتطبيق على الشاشة الرئيسية (يعمل على الرابط الرسمي؛ تتجاهله بيئات المعاينة) */
if ('serviceWorker' in navigator && location.protocol === 'https:') { try { navigator.serviceWorker.register('sw.js?v=20',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{}).catch(() => {}); } catch (e) {} }
