/* أقسام التثبيت والتربيط، والتفسير، والمراجعة والتقدم */
{
  const { $, $$, esc, ar, rich, stBadge, ST, KIND } = UI;
  window.Views = window.Views || {};
  /* أوجه الربع = صفحاته في المصحف */
  const faces = () => { const P = App.rub.pages; return P.map((p, i) => ({
    t: (p.note && i === P.length - 1 && P.length > 1 ? 'ختام الربع' : p.note && i === 0 ? 'بداية الربع' : 'الوجه ' + App.ORD[i]) + ' · صفحة ' + ar(p.n), from: p.from, to: p.to })); };
  let face = -1, kind = '';
  document.addEventListener('rub:change', () => { face = -1; kind = ''; });

  /* رسالة الأقسام التي تحتاج مادة الأكاديمية لهذا الربع */
  Views.noContent = (el, what) => {
    el.insertAdjacentHTML('beforeend', `<div class="card empty">
      ${UI.icon('leaf')}
      <h3>${what} للربع ${App.rub.ord} لم تُرفع بعد</h3>
      <p class="mute">هذا القسم يعتمد على مادة «التثبيت والتربيط» التي تعدّها الأكاديمية لكل ربع، ولا نكتبها من عندنا. ستظهر هنا فور إضافتها.</p>
      <p>وحتى ذلك الحين تعمل لهذا الربع: الحفظ بالآية والصفحة، وإخفاء الكلمات، والتفسير الميسر، واختبارات الآيات.</p>
      <div class="row"><a class="btn pri" href="#hifz">ابدئي الحفظ</a><a class="btn" href="#ikhfa">إخفاء الكلمات</a><a class="btn" href="#quiz">الاختبارات</a></div>
    </div>`);
  };

  Views.tathbeet = (el, p) => {
    const R = App.rub, FACES = faces();
    if (p.unit) { face = -1; kind = ''; }
    if (!R.hasContent) {
      el.innerHTML = `<h2>التثبيت والتربيط</h2>${hizbCard(R)}`;
      return Views.noContent(el, 'مادة التثبيت والتربيط');
    }
    const units = R.units.filter(u => (face < 0 || (u.v[0] >= FACES[face].from && u.v[0] <= FACES[face].to)) && (!kind || u.items.some(i => i.k === kind)));
    el.innerHTML = `
      <h2>التثبيت والتربيط</h2>
      ${hizbCard(R)}
      <details class="filters" ${face >= 0 || kind ? 'open' : ''}>
        <summary>تصفية العرض${face >= 0 || kind ? ' (مفعّلة)' : ''}</summary>
        <div class="row" style="margin:10px 0">
          <button class="btn sm ${face < 0 ? 'pri' : ''}" data-f="-1">كل الربع</button>
          ${FACES.map((f, i) => `<button class="btn sm ${face === i ? 'pri' : ''}" data-f="${i}">${f.t}</button>`).join('')}
        </div>
        <div class="row" style="margin-bottom:6px">
          <span class="mute" style="font-size:17px">نوع الوسيلة:</span>
          <button class="chip" data-k="" style="${!kind ? 'outline:2px solid var(--gold)' : ''}">الكل</button>
          ${Object.entries(KIND).map(([k, t]) => `<button class="chip k-${k}" data-k="${k}" style="${kind === k ? 'outline:2px solid var(--ink)' : ''}">${t}</button>`).join('')}
        </div>
      </details>
      ${units.map(u => `
        <article class="card unit" id="${u.id}">
          <h3>${rich(u.title)} <span class="sp"></span>${u.v.map(n => `<button class="chip" data-v="${n}">آية ${ar(n)}</button>`).join('')}</h3>
          <div class="items">${u.items.filter(i => !kind || i.k === kind).map(i => `<div class="it"><span class="k k-${i.k}">${KIND[i.k]}</span><div>${rich(i.x)}</div></div>`).join('')}</div>
          <div class="row" style="margin-top:10px"><button class="btn sm soft" data-m="${u.v[0]}">موضعها في الخريطة</button><button class="btn sm soft" data-q="${u.v[0]}">اختبري الآية</button><span class="sp"></span>${Feedback.btn('التثبيت والتربيط · ' + u.title.replace(/<[^>]+>/g, '') + ' · آية ' + ar(u.v[0]), 'في التثبيت والتربيط')}</div>
        </article>`).join('') || '<div class="card empty"><h3>لا توجد وسائل بهذه التصفية</h3><p>جرّبي وجهًا آخر أو نوع وسيلة مختلفًا.</p></div>'}
      <p class="mute" style="font-size:16px">المحتوى منقول من مادة «تثبيت وتربيط الربع ${R.ord}» الخاصة بالأكاديمية دون إضافة.</p>`;
    $$('[data-f]', el).forEach(b => b.onclick = () => { face = +b.dataset.f; Views.tathbeet(el, {}); App.top(); });
    $$('[data-k]', el).forEach(b => b.onclick = () => { kind = b.dataset.k; Views.tathbeet(el, {}); App.top(); });
    $$('[data-v]', el).forEach(b => b.onclick = () => App.go('hifz', { verse: +b.dataset.v }));
    $$('[data-m]', el).forEach(b => b.onclick = () => App.go('map', { verse: +b.dataset.m }));
    $$('[data-q]', el).forEach(b => b.onclick = () => App.go('quiz', { start: 'verse', verse: +b.dataset.q }));
    if (p.unit) { const t = document.getElementById(p.unit); if (t) setTimeout(() => { t.scrollIntoView({ block: 'start' }); t.style.outline = '3px solid var(--gold)'; }, 50); }
  };

  function hizbCard(R) {
    if (!R.hizbKey) return '';
    const q = (R.id - 1) % 4;
    return `<div class="card hizb">
        <p class="hz-l">جملة تثبيت أرباع الحزب ${App.ORD[R.hizb - 1]} من القرآن</p>
        <p class="sent">${esc(R.hizbKey.sentence)}</p>
        <div class="parts">${R.hizbKey.parts.map((x, i) => `<div class="${i === q ? 'cur' : ''}"><b>${esc(x[0])}</b><span class="qq">﴿${esc(x[1])}﴾</span><br><small>← ${esc(x[2])}</small></div>`).join('')}</div>
      </div>`;
  }

  Views.tafsir = el => {
    const FACES = faces();
    el.innerHTML = `
      <div class="row" style="margin-top:14px"><h2 style="margin:0">التفسير الميسر</h2><span class="sp"></span>${UI.fsCtl()}</div>
      <p class="mute">من «التفسير الميسر» – مجمع الملك فهد لطباعة المصحف الشريف، منقول كما هو.</p>
      ${FACES.map(f => `<h3 class="face-t">${f.t}</h3>
        ${App.verses.filter(v => v.n >= f.from && v.n <= f.to).map(v => `
        <div class="card">
          <div class="row"><span class="num">${ar(v.n)}</span><div class="quran" style="flex:1;font-size:calc(clamp(22px,3.4vw,28px)*var(--fz,1));line-height:2">${esc(v.w.join(' '))}</div></div>
          <div class="tafsir">${esc(v.tafsir)}</div>
          <div class="row" style="margin-top:8px"><button class="btn sm soft" data-v="${v.n}">احفظي هذه الآية</button><span class="sp"></span>${Feedback.btn('التفسير · آية ' + ar(v.n), 'في التفسير')}</div>
        </div>`).join('')}`).join('')}`;
    $$('[data-v]', el).forEach(b => b.onclick = () => App.go('hifz', { verse: +b.dataset.v }));
  };

  Views.review = el => {
    const d = Store.get(), r = App.rubStatus();
    const need = App.verses.filter(v => Store.status(v.n) === 'review');
    /* قائمة واحدة: آيات الربع التي تحتاج مراجعة + آيات عليها أخطاء مسجلة، ومع كل آية أخطاؤها */
    const toRev = [...new Set([...need.map(v => v.n), ...d.mistakes.map(m => m.v[0])])].sort((a, b) => a - b);
    const stale = App.verses.filter(v => { const x = d.verses[v.n]; return x && x.passes.length && Store.status(v.n) !== 'review'; })
      .sort((a, b) => (d.verses[a.n].last || '').localeCompare(d.verses[b.n].last || '')).slice(0, 5);
    const fresh = App.verses.every(v => Store.status(v.n) === 'new') && !d.mistakes.length;
    el.innerHTML = `
      <h2>المراجعة والتقدم</h2>
      ${fresh ? `<div class="card empty"><h3>لم تبدئي هذا الربع بعد</h3><p>ابدئي بحفظ أول آية، وهنا ستظهر أرقام تقدمك ومراجعتك أولًا بأول.</p><button class="btn pri" id="st0">ابدئي الحفظ من الآية ${ar(App.rub.from)}</button></div>` : `
      <div class="stats" style="margin-top:12px">
        <div class="stat"><b>${UI.pct(r.pct)}</b>نسبة الإنجاز</div>
        <div class="stat"><b>${ar(r.done)}</b>آية محفوظة بالاختبار</div>
        <div class="stat"><b>${ar(r.master)}</b>آية متقنة</div>
        <div class="stat"><b>${ar(toRev.length)}</b>آية للمراجعة</div>
      </div>`}
      <div class="card">
        <h3>خريطة حالات الآيات</h3>
        <div class="vgrid">${App.verses.map(v => `<button class="g-${Store.status(v.n)}" data-v="${v.n}" title="${ST[Store.status(v.n)]}">${ar(v.n)}</button>`).join('')}</div>
        <div class="row" style="margin-top:10px">${Object.keys(ST).map(stBadge).join('')}</div>
      </div>
      <div class="card">
        <div class="row"><h3 style="margin:0">آيات للمراجعة</h3><span class="sp"></span>${d.mistakes.length ? '<button class="btn sm pri" id="redo">أعيدي كل الأخطاء</button>' : ''}</div>
        ${toRev.length ? `<div class="list" style="margin-top:10px">${toRev.map(n => { const ms = d.mistakes.filter(m => m.v[0] === n); return `<div class="li revli"><span class="num">${ar(n)}</span><div class="revt"><span class="qq">${esc(App.verse(n).w.slice(0, 5).join(' '))}…</span>
          ${ms.map(m => `<div class="mis"><b>${esc(m.type)}:</b> ${UI.qf(m.q)}<br><span style="color:var(--ok)">الصواب: ${UI.qf(m.a)}</span></div>`).join('')}</div>
          <button class="btn sm soft" data-v="${n}">راجعيها</button><button class="btn sm" data-q="${n}">اختبريها</button></div>`; }).join('')}</div>`  : '<div class="empty-note"><b>لا توجد آيات للمراجعة الآن</b><span>أحسنتِ، واصلي الحفظ من حيث توقفتِ.</span></div>'}
      </div>
      <div class="card">
        <h3>نتائج آخر الاختبارات</h3>
        ${d.quizzes.length ? `<div class="list">${d.quizzes.slice(0, 8).map(q => `<div class="li"><b style="flex:1">${esc(q.name)}</b><span>${ar(q.ok)} من ${ar(q.total)}</span><span class="mute">${UI.ago(q.date)}</span></div>`).join('')}</div>`  : '<div class="empty-note"><b>لم تؤدي أي اختبار بعد</b><span>بعد تكرار آية وإخفائها، اختبري نفسك فيها من قسم الحفظ.</span></div>'}
      </div>
      <details class="card">
        <summary><b>كيف نحسب الإتقان؟</b></summary>
        <ul>
          <li><b>قيد الحفظ:</b> بدأتِ التكرار أو كشف الآية.</li>
          <li><b>محفوظة:</b> نجحتِ في سؤال على الآية وآخر نتيجة لها صحيحة.</li>
          <li><b>متقنة:</b> نجحتِ فيها في يومين مختلفين على الأقل.</li>
          <li><b>تحتاج مراجعة:</b> آخر إجابة عليها خاطئة، أو علّمتِها بنفسك للمراجعة.</li>
        </ul>
        <p class="mute" style="font-size:17px">${Auth.demo ? 'نسخة تجريبية: تقدمك محفوظ على هذا الجهاز فقط.' : 'تقدمك محفوظ في حسابك، ويظهر على أي جهاز تسجلين الدخول منه.'}</p>
        <button class="btn sm warn" id="reset">مسح كل تقدمي</button>
        <div id="resetQ"></div>
      </details>`;
    $$('[data-v]', el).forEach(b => b.onclick = () => App.go('hifz', { verse: +b.dataset.v }));
    $$('[data-q]', el).forEach(b => b.onclick = () => App.go('quiz', { start: 'verse', verse: +b.dataset.q }));
    const st0 = $('#st0', el); if (st0) st0.onclick = () => App.go('hifz', { verse: App.rub.from });
    const redo = $('#redo', el); if (redo) redo.onclick = () => App.go('quiz', { start: 'mistakes' });
    $('#reset', el).onclick = () => {
      $('#resetQ', el).innerHTML = '<p class="alert">متأكدة؟ سيُمسح كل التقدم على هذا الجهاز ولا يمكن استرجاعه.</p><button class="btn sm warn" id="reset2">نعم، امسحي</button>';
      $('#reset2', el).onclick = () => { Store.reset(); Views.review(el); App.refresh(); };
    };
  };

  /* أرباع السورة: نظرة على الأرباع العشرين وتقدمك في كل ربع */
  Views.rubs = el => {
    const tot = App.all.length;
    let done = 0, master = 0; App.all.forEach(v => { const x = Store.status(v.n); if (x === 'saved' || x === 'master') done++; if (x === 'master') master++; });
    el.innerHTML = `
      <h2>أرباع سورة البقرة</h2>
      <p class="mute">السورة في ${ar(App.index.rubs.length)} ربعًا على ${ar(App.index.pages.length)} صفحة (من ٢ إلى ٤٩). اختاري الربع الذي تحفظينه الآن.</p>
      ${App.all.every(v => Store.status(v.n) === 'new') ? `<div class="card empty"><h3>لم تبدئي الحفظ بعد</h3><p>اختاري الربع الذي تحفظينه من البطاقات بالأسفل، أو ابدئي بالربع الحالي.</p><button class="btn pri" id="st0">ابدئي الربع ${App.rub.ord}</button></div>` : `
      <div class="stats">
        <div class="stat"><b>${ar(done)}</b>آية محفوظة بالاختبار من ${ar(tot)}</div>
        <div class="stat"><b>${ar(master)}</b>آية متقنة</div>
        <div class="stat"><b>${UI.pct(Math.round(done / tot * 100))}</b>من السورة</div>
      </div>`}
      <div class="rubgrid">${App.index.rubs.map(r => {
        const st = App.rubStatus(r.id), c = App.content(r.id), cur = r.id === App.rub.id;
        return `<button class="rubcard ${cur ? 'cur' : ''}" data-r="${r.id}">
          <span class="rc-h"><b>الربع ${App.ORD[r.id - 1]}</b><span class="ring sm" style="--p:${st.pct}"><i>${UI.pct(st.pct)}</i></span></span>
          <span class="qq">﴿${esc(App.verse(r.from).w.slice(0, 3).join(' '))}﴾</span>
          <span class="mute">الآيات ${UI.rng(r.from, r.to)} · صفحة ${r.pages.length > 1 ? UI.rng(r.pages[0], r.pages[r.pages.length - 1]) : ar(r.pages[0])}</span>
          <span class="row" style="gap:6px">${c ? '<span class="st st-saved">مادة التثبيت متاحة</span>' : '<span class="st st-new">مادة التثبيت لم تُرفع بعد</span>'}${cur ? '<span class="st st-doing">الربع الحالي</span>' : ''}</span>
          ${r.cont ? `<span class="mute" style="font-size:15px">${esc(r.cont)}</span>` : ''}
        </button>`; }).join('')}</div>`;
    $$('[data-r]', el).forEach(b => b.onclick = () => App.setRub(+b.dataset.r, 'hifz'));
    const st0r = $('#st0', el); if (st0r) st0r.onclick = () => App.setRub(App.rub.id, 'hifz');
  };
}
