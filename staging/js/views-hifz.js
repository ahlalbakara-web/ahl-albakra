/* قسم الحفظ (الآية / الصفحة / الربع) وقسم إخفاء الكلمات */
{
  const { $, $$, esc, ar, rich, stBadge, ST, KIND } = UI;
  window.Views = window.Views || {};
  let level = 'aya', cur = 1, page = 2, reps = 5, count = 0, hidden = false;
  /* عند تغيير الربع نبدأ من أول آياته وأول صفحاته */
  document.addEventListener('rub:change', () => { cur = App.rub.from; page = App.rub.pages[0].n; count = 0; hidden = false; curtain = 0; hScope = 0; hMode = 'rub'; hVerse = App.rub.from; hState = {}; });

  Views.hifz = (el, p) => {
    document.body.classList.remove('pagelv');
    if (p.verse) { level = 'aya'; cur = p.verse; count = 0; hidden = false; }
    if (p.page) { level = 'page'; page = p.page; }
    if (p.level) level = p.level;
    if (level !== 'page') level = 'aya';
    if (!App.inRub(cur)) cur = App.rub.from;
    if (!App.rub.pages.some(x => x.n === page)) page = App.rub.pages[0].n;
    const LV = { aya: ['الحفظ آية آية', 'اقرئي واستمعي وكرري، ثم أخفي الآية واختبري نفسك.'],
      page: ['الحفظ بالصفحة', 'صفحة المصحف مع تلاوتها كاملة، وغطاء لتسميع حفظك.'] }[level];
    App.crumb(level === 'page' ? 'صفحة ' + ar(page) : 'آية ' + ar(cur));
    App.remember({ view: 'hifz', level, verse: cur, page });
    el.innerHTML = `
      <div class="vh ${level === 'page' ? 'compact' : ''}"><div><h2>${LV[0]}</h2><p class="mute">${LV[1]}</p></div>
        <div class="seg" role="tablist" aria-label="طريقة الحفظ">
          <button data-l="aya"><span class="lg">على مستوى </span>الآية</button>
          <button data-l="page"><span class="lg">على مستوى </span>الصفحة</button>
        </div></div>
      <div id="lvl"></div>`;
    $$('.seg button', el).forEach(b => {
      b.classList.toggle('on', b.dataset.l === level);
      b.onclick = () => { level = b.dataset.l; Views.hifz(el, {}); App.top(); };
    });
    (level === 'page' ? pageLv : aya)($('#lvl', el));
  };

  /* ===== مستوى الآية ===== */
  function aya(el) {
    const v = App.verse(cur), pg = App.pageOf(cur), st = Store.status(cur), r = Store.verse(cur);
    const units = App.unitsFor(cur);
    el.innerHTML = `
      <div class="card vcard">
        <div class="row vmeta">
          <span class="chip">آية ${ar(cur)} · صفحة ${ar(pg.n)}</span>
          ${stBadge(Store.status(cur))}
          <span class="sp"></span>${Feedback.btn('الحفظ آية آية · آية ' + ar(cur), 'في نص الآية')}
        </div>
        <div class="vtext ${hidden ? 'hid' : ''}" id="vt">
          <div class="quran">${esc(App.text(cur))} <span class="qq">﴿${ar(cur)}﴾</span></div>
          <div class="cover"><b>الآية مخفية: حاولي تسترجعيها من ذاكرتك</b><button class="btn pri" id="show2">أظهري الآية للتحقق</button></div>
        </div>
        <div class="tool-group"><h4>الصوت والعرض</h4>
          <div class="vtools">
            <button class="btn soft" id="listen">▶ استماع (الحصري)</button>
            ${UI.fsCtl()}
          </div>
          <div id="audioMsg"></div>
          <div class="row vnav">
            <button class="btn" id="prev" ${cur === App.rub.from ? 'disabled' : ''}>→ السابقة</button>
            <button class="btn pri" id="hide">${hidden ? 'أظهري الآية' : 'أخفي الآية'}</button>
            <button class="btn" id="next" ${cur === App.rub.to ? 'disabled' : ''}>التالية ←</button>
          </div>
        </div>
        <div class="tool-group"><h4>التكرار والإجراءات</h4>
        <div class="reps">
          <label>عدد مرات التكرار
            <select class="inp" id="repSel">${[3, 5, 7, 10, 20].map(n => `<option ${n === reps ? 'selected' : ''} value="${n}">${ar(n)}</option>`).join('')}</select>
          </label>
          <button class="btn gold" id="rep">كررتها (${ar(count)} من ${ar(reps)})</button>
          <div class="dots">${Array.from({ length: reps }, (_, i) => `<i class="${i < count ? 'f' : ''}"></i>`).join('')}</div>
          <span class="mute" style="font-size:16px">مجموع تكراراتك لهذه الآية: ${ar(r.reps)}</span>
        </div>
        <div class="row" style="margin-top:14px">
          <button class="btn" id="test">اختبري نفسك في هذه الآية</button>
          <details class="more"><summary class="btn">المزيد ${UI.icon('chev')}</summary>
            <div class="more-l">
              <button class="btn soft" id="toIkh">إخفاء كلمات هذه الآية</button>
              <button class="btn soft" id="toPage">افتحي صفحة ${ar(pg.n)} في المصحف</button>
              <button class="btn ${r.flag ? 'warn' : 'soft'}" id="flag">${r.flag ? '✓ معلّمة للمراجعة (إلغاء)' : 'علّميها: تحتاج مراجعة'}</button>
            </div></details>
        </div></div>
        ${UI.hint('aya') ? '<p class="swipe-hint">اسحبي على الآية يمينًا للتالية ويسارًا للسابقة.</p>' : ''}
        <div class="tafsir"><b>المعنى الميسر:</b> ${esc(v.tafsir)} ${Feedback.btn('المعنى الميسر · آية ' + ar(cur), 'في التفسير')}</div>
      </div>
      ${units.length ? `<div class="card"><h3>التثبيت والتربيط لهذه الآية</h3><div class="tips">${units.map(u => u.items.map(i => `<div class="it"><span class="k k-${i.k}">${KIND[i.k]}</span><div>${rich(i.x)}</div></div>`).join('')).join('')}</div>
        <div class="row" style="margin-top:10px"><button class="btn sm soft" id="toUnit">افتحي في قسم التثبيت</button><button class="btn sm soft" id="toMap">موضعها في الخريطة الذهنية</button></div></div>` : ''}
      <div class="card"><h3>آيات الربع</h3><p class="mute" style="font-size:17px">اللون يوضح حالة كل آية؛ اضغطي للانتقال.</p>
        <div class="vgrid">${App.verses.map(x => `<button class="g-${Store.status(x.n)} ${x.n === cur ? 'cur' : ''}" data-n="${x.n}" aria-label="آية ${x.n}: ${ST[Store.status(x.n)]}">${ar(x.n)}</button>`).join('')}</div></div>`;

    const setCur = n => { cur = n; count = 0; App.crumb('آية ' + ar(n)); App.remember({ verse: n, level: 'aya' }); aya(el); App.top(); };
    $('#prev', el).onclick = () => setCur(cur - 1);
    $('#next', el).onclick = () => setCur(cur + 1);
    $('#hide', el).onclick = () => { if (hidden) Store.seen(cur); hidden = !hidden; aya(el); };
    $('#show2', el).onclick = () => { Store.seen(cur); hidden = false; aya(el); };
    $('#repSel', el).onchange = e => { reps = +e.target.value; count = Math.min(count, reps); aya(el); };
    $('#rep', el).onclick = () => {
      count = Math.min(count + 1, reps); Store.rep(cur); aya(el);
      if (count === reps) $('#audioMsg', el).innerHTML = `<p class="note">أحسنتِ! أتممتِ ${ar(reps)} تكرارات. جرّبي الآن إخفاء الآية واسترجاعها، ثم اختبري نفسك.</p>`;
    };
    $('#flag', el).onclick = () => { Store.flag(cur, !Store.verse(cur).flag); aya(el); App.refresh(); };
    $('#toIkh', el).onclick = () => App.go('ikhfa', { verse: cur });
    $('#test', el).onclick = () => App.go('quiz', { start: 'verse', verse: cur });
    $('#toPage', el).onclick = () => { page = pg.n; level = 'page'; Views.hifz($('#view'), {}); App.top(); };
    $('#listen', el).onclick = () => UI.play(cur, reps, u => {
      $('#audioMsg', el).innerHTML = `<p class="alert">التلاوة لا تعمل داخل هذه المعاينة. <a href="${u}" target="_blank" rel="noopener">افتحي تلاوة الآية ${ar(cur)} بصوت الحصري</a>. ستعمل داخل الصفحة بعد نشر الموقع على Google Apps Script.</p>`;
    });
    $$('.vgrid button', el).forEach(b => b.onclick = () => setCur(+b.dataset.n));
    UI.swipe($('#vt', el), () => cur < App.rub.to ? setCur(cur + 1) : App.toast('هذه آخر آية في الربع'), () => cur > App.rub.from ? setCur(cur - 1) : App.toast('هذه أول آية في الربع'));
    if (units.length) {
      $('#toUnit', el).onclick = () => App.go('tathbeet', { unit: units[0].id });
      $('#toMap', el).onclick = () => App.go('map', { verse: cur });
    }
  }

  /* ===== مستوى الصفحة =====
     الصفحة تظهر كاملة على الشاشة، والتحكم في الغطاء على الصفحة نفسها:
     أزرار عائمة أسفل الصورة + سحب حافة الغطاء. الغطاء يقف على حدود السطور (PAGE_LINES). */
  let zoom = 1, curtain = 0; /* curtain = عدد السطور المخفية من أسفل */
  function pageLv(el) {
    document.body.classList.add('pagelv');
    const P = App.rub.pages, pg = P.find(x => x.n === page);
    const vs = App.verses.filter(v => v.n >= pg.from && v.n <= pg.to);
    const L = (window.PAGE_LINES || {})[page] || [];
    const N = L.length || 15;
    curtain = Math.min(curtain, N);
    el.innerHTML = `
      ${pg.note ? `<p class="note"><img src="../images/rub-end.png" alt="علامة نهاية الربع" class="rubmark"> ${rich(pg.note)}</p>` : ''}
      <div class="ptool no-print">
        <button class="btn sm pri" id="pPlay">${UI.icon('play')} استمعي<span class="lg"> للصفحة</span></button>
        <button class="btn sm" id="pPause" disabled aria-label="إيقاف مؤقت" title="إيقاف مؤقت">${UI.icon('pause')}</button>
        <button class="btn sm" id="pStop" disabled aria-label="إنهاء التلاوة" title="إنهاء التلاوة">${UI.icon('stop')}</button>
        <label class="prep">تكرار الصفحة <select class="inp" id="pRep" aria-label="عدد مرات تكرار الصفحة">${[1,3,5,10].map(n=>`<option value="${n}">${ar(n)}</option>`).join('')}<option value="0">مستمر</option></select></label>
        <span class="now" id="pRepNow" aria-live="polite"></span>
        <span class="now" id="pNow"></span>
        <span class="sp"></span>
        ${Feedback.btn('الحفظ بالصفحة · صفحة ' + ar(page))}
        <details class="more pmore"><summary class="btn sm">اختبري<span class="lg"> الصفحة</span> ${UI.icon('chev')}</summary>
          <div class="more-l">
            <button class="btn soft" id="tOrder" ${vs.length < 3 ? 'disabled' : ''}>رتّبي آيات الصفحة</button>
            <button class="btn soft" id="tNext">بدايات الآيات</button>
            <button class="btn soft" id="tHide">إخفاء كلمات الصفحة</button>
            <span class="pm-err">${Feedback.btn('الحفظ بالصفحة · صفحة ' + ar(page))}</span>
            <p class="pm-h">احفظي آية من الصفحة منفردة:</p>
            <div class="row">${vs.map(v => `<button class="chip" data-v="${v.n}">آية ${ar(v.n)} ${stBadge(Store.status(v.n))}</button>`).join('')}</div>
          </div></details>
      </div>
      <div id="pMsg"></div>
      <div class="pstage">
        <div class="mwrap" id="mwrap">
          <div class="mushaf" id="mushaf">
            <div class="inner ld" id="inner">
              <img src="${pg.img}" alt="صفحة ${page} من المصحف (سورة البقرة)" decoding="async" fetchpriority="high" id="pimg">
              <div class="curtain" id="curtain" role="slider" aria-label="غطاء إخفاء السطور" aria-valuemin="0" aria-valuemax="${N}" tabindex="0">
                <span class="grip" aria-hidden="true"><i></i></span><b id="ctext"></b>
              </div>
            </div>
          </div>
          <div class="mfloat no-print">
            <button id="zin" aria-label="تكبير" title="تكبير">${UI.icon('zin')}</button>
            <button id="zout" aria-label="تصغير" title="تصغير">${UI.icon('zout')}</button>
            <button id="zfit" aria-label="الصفحة كاملة" title="الصفحة كاملة">${UI.icon('fit')}</button>
            <button id="full" aria-label="ملء الشاشة" title="ملء الشاشة">${UI.icon('full')}</button>
          </div>

        </div>
        <div class="cbar no-print" id="cbar">
            <button id="more">أخفي سطرًا</button>
            <button id="less">اكشفي سطرًا</button>
            <button id="all">أخفي الكل</button>
          </div>
        ${UI.hint('page') ? '<p class="swipe-hint">اسحبي الصفحة يمينًا للتالية ويسارًا للسابقة، واسحبي حافة الغطاء لأعلى وأسفل.</p>' : ''}
      </div>
      <div class="row nav-rubs">
        ${page > App.index.pages[0].n ? `<button class="btn" id="pgPrev">→ الصفحة السابقة (${ar(page - 1)})</button>` : ''}
        <span class="sp"></span>
        ${page < App.index.pages[App.index.pages.length - 1].n ? `<button class="btn" id="pgNext">الصفحة التالية (${ar(page + 1)}) ←</button>` : ''}
      </div>`;
    /* الصفحة السابقة والتالية في السورة كلها؛ ينتقل الربع تلقائيًا عند الحاجة */
    const goPage = n => { curtain = 0; App.go('hifz', { page: n }); };
    if ($('#pgPrev', el)) $('#pgPrev', el).onclick = () => goPage(page - 1);
    if ($('#pgNext', el)) $('#pgNext', el).onclick = () => goPage(page + 1);
    /* تلاوة الصفحة كاملة */
    const full = []; for (let n = pg.pFrom || pg.from; n <= (pg.pTo || pg.to); n++) full.push(n);
    const pBtns = on => { $('#pPause', el).disabled = !on; $('#pStop', el).disabled = !on; };
    const mark = n => $$('[data-v]', el).forEach(c => c.classList.toggle('playing', +c.dataset.v === n));
    /* المشغل الصغير وأزرار الشريط يتحكمان في نفس التلاوة */
    UI.onAudio = (st, n) => {
      if (!el.isConnected || !$('#pPause', el) || !$('#pNow', el)) return;
      if (st === 'stop') { pBtns(false); mark(0); $('#pPause', el).innerHTML = UI.icon('pause'); return; }
      pBtns(true); $('#pPause', el).innerHTML = st === 'pause' ? UI.icon('play') : UI.icon('pause');
    };
    $('#pPlay', el).onclick = () => {
      $('#pMsg', el).innerHTML = '';
      UI.playSeq(full, {
        repeat: +$('#pRep', el).value,
        title: 'سورة البقرة · صفحة ' + page,
        onRepeat: (r, t) => { const x = $('#pRepNow', el); if (!x) return; x.textContent = t ? `التكرار ${ar(r)} من ${ar(t)}` : `التكرار ${ar(r)} · مستمر`; },
        onVerse: n => { const x = $('#pNow', el); if (!x) return; x.innerHTML = `الآية <b>${ar(n)}</b> (${ar(full.indexOf(n) + 1)} من ${ar(full.length)})`; mark(n); },
        onEnd: () => { const x = $('#pNow', el), y = $('#pRepNow', el); if (x) x.textContent = 'انتهت التلاوة'; if (y) y.textContent = ''; },
        onFail: () => { $('#pNow', el).textContent = '';
          $('#pMsg', el).innerHTML = `<p class="alert">التلاوة لا تعمل داخل هذه المعاينة، وستعمل بعد نشر المنصة. حتى ذلك الحين افتحي تلاوة آيات الصفحة:<br>${full.map(x => `<a href="${UI.audioUrl(x)}" target="_blank" rel="noopener">آية ${ar(x)}</a>`).join(' · ')}</p>`; }
      });
    };
    /* العودة للصفحة أثناء تلاوة جارية (بدأت ثم تنقلت الطالبة): الأزرار والعداد يعكسان الحالة الحالية */
    const st0 = UI.audioState();
    if (st0.active && st0.seq) { pBtns(true); $('#pRep', el).value = String(st0.total); if ($('#pRep', el)._dd) $('#pRep', el)._dd.sync();
      $('#pRepNow', el).textContent = st0.total ? `التكرار ${ar(st0.round)} من ${ar(st0.total)}` : `التكرار ${ar(st0.round)} · مستمر`; }
    $('#pPause', el).onclick = () => UI.toggle();
    $('#pStop', el).onclick = () => { UI.stop(); $('#pNow', el).textContent = ''; $('#pRepNow', el).textContent = ''; };

    /* ===== الصفحة كاملة على الشاشة دون تمرير ===== */
    const img = $('#pimg', el), inner = $('#inner', el), ms = $('#mushaf', el);
    let base = 0; /* عرض الصفحة كاملة بالبكسل */
    /* الصفحة كبيرة: على الجوال بعرض الشاشة، وعلى التابلت والكمبيوتر بارتفاع الشاشة؛
       ويتحرك العرض تلقائيًا ليبدأ من شريط التلاوة، فتظهر الصفحة كاملة تحته */
    const sticky = () => ['.ctx', '.tabs'].reduce((h, q) => { const n = document.querySelector(q); if (!n) return h; const cs = getComputedStyle(n); return cs.position === 'sticky' && cs.display !== 'none' ? h + n.offsetHeight : h; }, 0);
    const fit = () => {
      if (!el.isConnected) return removeEventListener('resize', fit);
      const ratio = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : .737;
      const nav = innerWidth <= 900 ? 84 : 0;
      const side = innerWidth > 900; /* على الشاشات الواسعة أزرار الغطاء بجانب الصفحة */
      const cb = side ? 0 : $('#cbar', el).offsetHeight + 8;
      const tool = $('.ptool', el).offsetHeight + 10;
      const avail = Math.max(300, innerHeight - sticky() - tool - nav - cb - 14);
      const wrapW = $('.pstage', el).clientWidth - (side ? $('#cbar', el).offsetWidth + 14 : 0);
      base = Math.min(wrapW, Math.floor(avail * ratio));
      ms.style.maxHeight = Math.ceil(base / ratio) + 2 + 'px';
      ms.style.width = base + 'px'; $('#mwrap', el).style.width = base + 'px';
      inner.style.width = base * zoom + 'px';
    };
    const focusPage = () => { const t = $('.ptool', el).getBoundingClientRect().top + scrollY - sticky() - 6; if (t > 0) window.scrollTo({ top: t, behavior: 'instant' }); };
    const loaded = () => {
      inner.classList.remove('ld'); fit(); requestAnimationFrame(focusPage);
      [page - 1, page + 1].forEach(n => { const q = App.index.pages.find(x => x.n === n); if (q) { const im = new Image(); im.src = q.img; } });
    };

    fit();
    img.complete && img.naturalWidth ? loaded() : img.addEventListener('load', loaded, { once: true });
    UI.swipe(ms, () => page < App.index.pages[App.index.pages.length - 1].n ? goPage(page + 1) : App.toast('هذه آخر صفحة في السورة'),
      () => page > App.index.pages[0].n ? goPage(page - 1) : App.toast('هذه أول صفحة في السورة'), () => zoom === 1 && !dragging);
    const setZ = z => { zoom = Math.min(3, Math.max(1, z)); inner.style.width = base * zoom + 'px'; };
    $('#zin', el).onclick = () => setZ(zoom + .25);
    $('#zout', el).onclick = () => setZ(zoom - .25);
    $('#zfit', el).onclick = () => setZ(1);
    $('#full', el).onclick = () => { const m = $('.pstage', el); (m.requestFullscreen ? m.requestFullscreen() : Promise.reject()).then(() => setTimeout(fit, 200)).catch(() => setZ(2)); };
    document.addEventListener('fullscreenchange', () => setTimeout(fit, 200), { once: true });

    /* ===== الغطاء: يقف على حدود السطور ===== */
    const edge = i => !L.length ? i / N : i === 0 ? Math.max(0, L[0][0] - .008) : (L[i - 1][1] + L[i][0]) / 2; /* أعلى السطر i */
    const cur = $('#curtain', el);
    const setC = k => {
      curtain = Math.min(N, Math.max(0, k));
      const h = curtain ? (1 - edge(N - curtain)) * 100 : 0;
      cur.style.height = h + '%';
      cur.classList.toggle('on', curtain > 0);
      cur.setAttribute('aria-valuenow', curtain);
      $('#ctext', el).textContent = curtain >= 2 ? 'سمّعي من حفظك ثم اكشفي' : '';
      $('#less', el).disabled = !curtain;
      $('#more', el).disabled = curtain === N;
      const all = $('#all', el);
      all.textContent = curtain === N ? 'اكشفي الكل' : 'أخفي الكل';
    };
    $('#more', el).onclick = () => setC(curtain + 1);
    $('#less', el).onclick = () => setC(curtain - 1);
    $('#all', el).onclick = () => setC(curtain === N ? 0 : N);
    cur.onkeydown = e => { if (e.key === 'ArrowUp') { e.preventDefault(); setC(curtain + 1); } else if (e.key === 'ArrowDown') { e.preventDefault(); setC(curtain - 1); } };
    /* السحب: من حافة الغطاء أو من الغطاء نفسه، ويثبت على أقرب حدّ سطر */
    let dragging = false;
    const kAt = clientY => {
      const r = inner.getBoundingClientRect(), f = (clientY - r.top) / r.height;
      let best = 0, bd = Math.abs(1 - f); /* k = 0: الغطاء عند أسفل الصفحة */
      for (let k = 1; k <= N; k++) { const d = Math.abs(edge(N - k) - f); if (d < bd) { bd = d; best = k; } }
      return best;
    };
    cur.addEventListener('pointerdown', e => { dragging = true; cur.setPointerCapture(e.pointerId); cur.classList.add('drag'); });
    cur.addEventListener('pointermove', e => { if (dragging) setC(kAt(e.clientY)); });
    const end = () => { dragging = false; cur.classList.remove('drag'); };
    cur.addEventListener('pointerup', end); cur.addEventListener('pointercancel', end);
    setC(curtain);

    $$('[data-v]', el).forEach(b => b.onclick = () => App.go('hifz', { verse: +b.dataset.v }));
    $('#tOrder', el).onclick = () => App.go('quiz', { start: 'order', scope: page });
    $('#tNext', el).onclick = () => App.go('quiz', { start: 'next', scope: page });
    $('#tHide', el).onclick = () => App.go('ikhfa', { scope: page });
  }

  /* ===== إخفاء الكلمات: تُخفى الكلمات وتضغطين على الآية لإظهارها ===== */
  let hScope = 0, hLevel = 'all', hState = {}, hMode = 'rub', hVerse = 1;
  const LEVELS = { all: 'كل الكلمات', first: 'أظهري أول كلمة فقط', half: 'نصف الكلمات', alt: 'كلمة وكلمة' };
  function pattern(n) {
    const w = App.verse(n).w;
    if (hLevel === 'all') return w.map(() => true);
    if (hLevel === 'first') return w.map((_, i) => i > 0);
    if (hLevel === 'alt') return w.map((_, i) => i % 2 === 1);
    const idx = UI.shuffle(w.map((_, i) => i)).slice(0, Math.ceil(w.length / 2));
    return w.map((_, i) => idx.includes(i));
  }
  function build() { hState = {}; scopeVerses().forEach(v => hState[v.n] = pattern(v.n)); }
  const scopeVerses = () => {
    if (hMode === 'aya') return [App.verse(hVerse)];
    const pg = hMode === 'page' && App.index.pages.find(p => p.n === hScope);
    return pg ? App.all.slice(pg.from - 1, pg.to) : App.verses;
  };

  Views.ikhfa = (el, p) => {
    if (p.scope !== undefined) { hScope = p.scope; hMode = p.scope ? 'page' : 'rub'; hState = {}; }
    if (p.verse) { hMode = 'aya'; hVerse = p.verse; hState = {}; }
    if (!App.inRub(hVerse)) hVerse = App.rub.from;
    if (hMode === 'page' && !App.rub.pages.some(x => x.n === hScope)) hScope = App.rub.pages[0].n;
    App.crumb(hMode === 'aya' ? 'آية ' + ar(hVerse) : hMode === 'page' ? 'صفحة ' + ar(hScope) : 'الربع كاملًا');
    if (!Object.keys(hState).length || scopeVerses().some(v => !hState[v.n])) build();
    el.innerHTML = `
      <div class="vh"><div><h2>اختبار إخفاء الكلمات</h2>
        <p class="mute">اضغطي رقم الآية لكشفها، أو كلمة واحدة لتلميح سريع.</p></div>
        <div class="seg" role="tablist" aria-label="مستوى الاختبار">
          <button data-hm="aya" class="${hMode === 'aya' ? 'on' : ''}"><span class="lg">على مستوى </span>الآية</button>
          <button data-hm="page" class="${hMode === 'page' ? 'on' : ''}"><span class="lg">على مستوى </span>الصفحة</button>
          <button data-hm="rub" class="${hMode === 'rub' ? 'on' : ''}">الربع كله</button>
        </div></div>
      <div class="card row">
        ${hMode === 'aya' ? `<label>الآية <select class="inp" id="hvs">${App.verses.map(v => `<option value="${v.n}">آية ${ar(v.n)} · ${esc(v.w.slice(0, 3).join(' '))}</option>`).join('')}</select></label>
          <button class="btn" id="hPrev" ${hVerse === App.rub.from ? 'disabled' : ''}>→ السابقة</button><button class="btn" id="hNext" ${hVerse === App.rub.to ? 'disabled' : ''}>التالية ←</button>` : ''}
        ${hMode === 'page' ? `<label>الصفحة <select class="inp" id="hs">${App.rub.pages.map(p => `<option value="${p.n}">صفحة ${ar(p.n)} · الآيات ${ar(p.from)}–${ar(p.to)}</option>`).join('')}</select></label>` : ''}
        <label>درجة الإخفاء <select class="inp" id="hl">${Object.entries(LEVELS).map(([k, t]) => `<option value="${k}" ${k === hLevel ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <span class="sp"></span>
        <button class="btn" id="hAll">أخفي الكل</button>
        <button class="btn" id="sAll">أظهري الكل</button>
      </div>
      <div class="hv" id="hv"></div>`;
    $$('[data-hm]', el).forEach(b => b.onclick = () => { hMode = b.dataset.hm; if (hMode === 'page' && !hScope) hScope = App.pageOf(hVerse).n; build(); Views.ikhfa(el, {}); App.top(); });
    const setV = n => { hVerse = n; build(); Views.ikhfa(el, {}); App.top(); };
    if (hMode === 'aya') { $('#hvs', el).value = hVerse; $('#hvs', el).onchange = e => setV(+e.target.value); $('#hPrev', el).onclick = () => setV(hVerse - 1); $('#hNext', el).onclick = () => setV(hVerse + 1); }
    if (hMode === 'page') { $('#hs', el).value = hScope; $('#hs', el).onchange = e => { hScope = +e.target.value; build(); Views.ikhfa(el, {}); App.top(); }; }
    $('#hl', el).onchange = e => { hLevel = e.target.value; build(); Views.ikhfa(el, {}); };
    $('#hAll', el).onclick = () => { build(); rows(); };
    $('#sAll', el).onclick = () => { Object.keys(hState).forEach(n => hState[n] = hState[n].map(() => false)); rows(); };
    const hv = $('#hv', el);
    let selV = 0;
    /* تكبير صفحة المصحف: الافتراضي ملء العرض، وعلى الجوال ١٥٠٪ لسهولة القراءة مع التمرير الأفقي */
    let mz = 1; try { mz = +localStorage.getItem('ahl-albaqarah-staging-mz') || (innerWidth < 700 ? 1.5 : 1); } catch (er) {}
    /* صفحة المصحف: السطور كما في مصحف المدينة، والكلمات من النص المعتمد */
    function mushaf() {
      const L = (window.BAQ_LINES || {})[hScope];
      if (!L) return false;
      const lastIdx = n => App.verse(n).w.length - 1;
      hv.innerHTML = `<div class="mtools no-print"><span class="mute">حجم الصفحة</span>
          <button class="btn sm" data-z="-1" aria-label="تصغير الصفحة" ${mz <= 1 ? 'disabled' : ''}>－</button>
          <b class="zv">${UI.pct(Math.round(mz * 100))}</b>
          <button class="btn sm" data-z="1" aria-label="تكبير الصفحة" ${mz >= 2 ? 'disabled' : ''}>＋</button>
          <button class="btn sm" data-z="0" ${mz === 1 ? 'disabled' : ''}>ملء العرض</button></div>
        <div class="mpage"><div class="mzoom" style="width:${mz * 100}%"><div class="mframe">${L.map(line => line === 'h' ? '<div class="ml hd"><span>سورة البقرة</span></div>'
        : line === 'b' ? `<div class="ml bs">${esc(window.BAQ_BASMALA)}</div>`
        : `<div class="ml">${line.map(([n, a, b]) => { let h = ''; const st = hState[n] || [];
            for (let i = a; i <= b; i++) h += `<span class="w ${st[i] ? 'h' : ''} ${n === selV ? 'sel' : ''}" data-n="${n}" data-i="${i}">${esc(App.verse(n).w[i])}</span>`;
            if (b === lastIdx(n)) h += `<button class="vn ${n === selV ? 'sel' : ''}" data-show="${n}" aria-label="أظهري الآية ${n}">${ar(n)}</button>`;
            return h; }).join('')}</div>`).join('')}</div></div></div>
        <div class="hbar hacts" id="hbar">${selV ? (hState[selV].some(Boolean)
          ? `<b>الآية ${ar(selV)}</b><button class="btn sm pri" data-show="${selV}">أظهري الآية</button>`
          : `<b>الآية ${ar(selV)}</b><button class="btn sm soft" data-ok="${selV}">كانت صحيحة</button><button class="btn sm warn" data-no="${selV}">أخطأت فيها</button><button class="btn sm" data-re="${selV}">أخفيها مرة أخرى</button>`)
          : '<span class="mute">اضغطي على رقم آية لكشفها وتسجيل نتيجتك.</span>'}</div>`;
      return true;
    }
    function rows() {
      if (hMode === 'page' && mushaf()) return;
      hv.innerHTML = scopeVerses().map(v => {
        const h = hState[v.n], open = !h.some(Boolean);
        return `<div class="hrow" data-n="${v.n}">
          <button class="num" data-show="${v.n}" aria-label="أظهري الآية ${v.n}">${ar(v.n)}</button>
          <div style="flex:1">
            <div class="hwords">${v.w.map((w, i) => `<span class="w ${h[i] ? 'h' : ''}" data-i="${i}">${esc(w)}</span>`).join('')}</div>
            <div class="hacts">${open
              ? `<button class="btn sm soft" data-ok="${v.n}">كانت صحيحة</button><button class="btn sm warn" data-no="${v.n}">أخطأت فيها</button><button class="btn sm" data-re="${v.n}">أخفيها مرة أخرى</button>`
              : `<button class="btn sm pri" data-show="${v.n}">أظهري الآية</button>`}</div>
          </div></div>`;
      }).join('');
    }
    hv.onclick = e => {
      const z = e.target.closest('[data-z]');
      if (z) { const d = +z.dataset.z; mz = d === 0 ? 1 : Math.min(2, Math.max(1, Math.round((mz + d * .25) * 100) / 100)); try { localStorage.setItem('ahl-albaqarah-staging-mz', mz); } catch (er) {} rows(); return; }
      const t = e.target.closest('button,.w'); if (!t) return;
      const row = t.closest('.hrow'), n = +(t.dataset.n || t.dataset.show || t.dataset.ok || t.dataset.no || t.dataset.re || (row && row.dataset.n));
      if (t.classList.contains('w')) { if (t.classList.contains('h')) { t.classList.remove('h'); t.classList.add('peek'); hState[n][+t.dataset.i] = false; } return; }
      if (t.dataset.show) { hState[n] = hState[n].map(() => false); Store.seen(n); selV = n; }
      if (t.dataset.re) selV = n;
      if (t.dataset.re) hState[n] = pattern(n);
      if (t.dataset.ok) { Store.seen(n); t.closest('.hacts').innerHTML = '<span class="st st-saved">أحسنتِ</span>'; return; }
      if (t.dataset.no) { Store.flag(n, true); App.refresh(); t.closest('.hacts').innerHTML = '<span class="st st-review">أُضيفت لقائمة المراجعة</span>'; return; }
      rows();
    };
    rows();
  };
}
