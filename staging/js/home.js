/* الرئيسية: أين وصلتِ، وماذا تفعلين الآن، وخطوات الحفظ بالترتيب */
{
  const { $, $$, esc, ar, pct, rng, icon } = UI;
  window.Views = window.Views || {};

  const STEPS = [
    { v: 'hifz', ic: 'book', t: 'اقرئي واستمعي وكرّري', d: 'آية آية مع صورة المصحف، وكرري كل آية حتى تثبت.' },
    { v: 'ikhfa', ic: 'eyeoff', t: 'أخفي الكلمات واسترجعي', d: 'تُخفى الكلمات وتسمّعين من حفظك ثم تكشفين للتحقق.' },
    { v: 'tathbeet', ic: 'link', t: 'ثبّتي واربطي', d: 'وسائل الأكاديمية لربط الآيات والمتشابهات.' },
    { v: 'quiz', ic: 'target', t: 'اختبري نفسك', d: 'الآية تصبح «محفوظة» عند نجاحك في اختبارها.' },
    { v: 'review', ic: 'chart', t: 'راجعي أخطاءك', d: 'الآيات التي تحتاج مراجعة وأخطاء الاختبارات.' }
  ];

  /* جلسة اليوم: من السجلات الفعلية فقط (آخر نشاط لكل آية، وأيام النجاح، والاختبارات) */
  function today() {
    const d = new Date(), t = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const D = Store.get(), V = Object.entries(D.verses);
    const worked = V.filter(([, r]) => r.last === t).length;
    const passed = V.filter(([, r]) => r.passes.includes(t)).length;
    const qz = D.quizzes.filter(q => q.date === t);
    /* آيات نجحت فيها في يوم سابق فقط: نجاحها اليوم يجعلها «متقنة» */
    const toMaster = V.filter(([n, r]) => Store.status(+n) === 'saved' && !r.passes.includes(t)).map(([n]) => +n);
    const idle = !worked && !qz.length;
    return `<section class="card today">
      <div class="row"><h2 class="sec-h" style="margin:0">${icon('calendar')} جلسة اليوم</h2><span class="sp"></span>
        <span class="mute" style="font-size:16px">${d.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
      ${idle ? '<p class="mute" style="margin:8px 0 0">لم تبدئي جلسة اليوم بعد. ابدئي من الخطوة المقترحة بالأسفل، وستظهر هنا أرقامك الفعلية.</p>' : `
      <div class="tstats">
        <div><b>${ar(worked)}</b><span>آية تدرّبتِ عليها اليوم</span></div>
        <div><b>${ar(passed)}</b><span>آية نجحتِ في اختبارها اليوم</span></div>
        <div><b>${ar(qz.length)}</b><span>${qz.length ? `اختبار اليوم · آخر نتيجة ${ar(qz[0].ok)} من ${ar(qz[0].total)}` : 'اختبار اليوم'}</span></div>
      </div>`}
      ${toMaster.length ? `<p class="tnote">${ar(toMaster.length)} آية نجحتِ فيها في يوم سابق؛ اختبريها اليوم لتصبح «متقنة».
        <button class="btn sm soft" id="toMaster" data-v="${toMaster[0]}">اختبري آية ${ar(toMaster[0])}</button></p>` : ''}
    </section>`;
  }

  Views.home = (el, params) => {
    if (window.Auth && Auth.user && Auth.user.role !== 'student' && Views.dash) return Views.dash(el, params);
    const R = App.rub, r = App.rubStatus(), last = App.last();
    const need = App.verses.filter(v => Store.status(v.n) === 'review').length;
    const cont = last && last.rub === R.id && last.view;
    const contTxt = cont ? `${App.NAMES[last.view]}${last.view !== 'hifz' ? '' : last.level === 'page' ? ' · صفحة ' + ar(last.page) : ' · آية ' + ar(last.verse || R.from)}` : '';
    /* خطوة مقترحة تتبع التقدم الفعلي: لا اختبار قبل قراءة وتكرار وإخفاء واسترجاع */
    const D = Store.get();
    const practiced = App.verses.some(v => { const x = D.verses[v.n]; return x && x.seen > 0 && Store.status(v.n) === 'doing'; });
    const repeating = r.s.some(x => x === 'doing');
    let sug = 0;
    if (repeating) sug = 1;
    if (practiced) sug = 3;
    if (r.done === r.total && r.master < r.total) sug = 3;
    if (need) sug = 4;

    el.innerHTML = `
      <section class="welcome">
        <div class="ring" style="--p:${r.pct}"><i>${pct(r.pct)}</i></div>
        <div class="w-t">
          <p class="eyebrow">ربعك الحالي</p>
          <h1>${esc(R.title)}</h1>
          <p class="meta">${R.nick ? esc(R.nick) + ' · ' : ''}يبدأ بـ <span class="qq">﴿${esc(R.opening)}﴾</span> · الآيات ${rng(R.from, R.to)} · الصفحات ${R.pages.length > 1 ? rng(R.pages[0].n, R.pages[R.pages.length - 1].n) : ar(R.pages[0].n)}</p>
          <p class="hero-p">${r.started ? `${ar(r.done)} من ${ar(r.total)} آية محفوظة بالاختبار · ${ar(r.master)} متقنة${need ? ` · ${ar(need)} تحتاج مراجعة` : ''}` : `${ar(r.total)} آية في هذا الربع، ابدئي من الخطوة الأولى.`}</p>
          <div class="row">
            ${cont ? `<button class="btn pri" id="cont">${icon('play')} أكملي من حيث توقفتِ: ${esc(contTxt)}</button>` : `<button class="btn pri" id="start">${icon('play')} ابدئي الحفظ من الآية ${ar(R.from)}</button>`}
            ${need ? `<a class="btn warn" href="#review">راجعي ${ar(need)} آية</a>` : ''}
            <a class="btn" href="#rubs">أرباع السورة</a>
          </div>
        </div>
      </section>

      ${window.Tour && !Tour.seen() ? `<section class="card tour-cta"><h2 class="sec-h" style="margin-top:0">جديدة على المنصة؟</h2><p class="mute">جولة قصيرة من ٤ خطوات تعرّفك على الحفظ والتقدم وحسابك.</p><div class="row"><button class="btn pri" id="tourGo">ابدئي الجولة</button><button class="btn" id="tourNo">لاحقًا</button></div></section>` : ''}

      ${today()}

      <h2 class="sec-h">خطوات الحفظ بالترتيب</h2>
      <p class="mute">امشي عليها بالترتيب؛ المقترحة لكِ الآن مميزة.</p>
      <ol class="steps">${STEPS.map((s, i) => `
        <li><${s.v === 'tathbeet' && !R.hasContent ? 'div' : 'a'} href="#${s.v}" class="step ${i === sug ? 'sug' : ''} ${s.v === 'tathbeet' && !R.hasContent ? 'dis' : ''}">
          <span class="n">${ar(i + 1)}</span>${icon(s.ic)}
          <b>${s.t}</b><span>${s.d}</span>
          ${i === sug ? '<em>الخطوة المقترحة الآن</em>' : ''}
          ${s.v === 'tathbeet' && !R.hasContent ? '<em class="off">قريبًا لهذا الربع</em>' : ''}
        </${s.v === 'tathbeet' && !R.hasContent ? 'div' : 'a'}></li>`).join('')}</ol>`;

    const c = $('#cont', el);
    if (c) c.onclick = () => App.go(last.view, last.view === 'hifz' ? (last.level === 'page' ? { page: last.page } : { verse: last.verse || R.from }) : {});
    const st = $('#start', el); if (st) st.onclick = () => App.go('hifz', { verse: R.from });
    const tg = $('#tourGo', el); if (tg) tg.onclick = () => Tour.start();
    const tn = $('#tourNo', el); if (tn) tn.onclick = () => { Tour.dismiss(); Views.home(el, params); };
    const tm = $('#toMaster', el); if (tm) tm.onclick = () => App.go('quiz', { start: 'verse', verse: +tm.dataset.v });
  };
}
