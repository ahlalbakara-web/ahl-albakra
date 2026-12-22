/* جولة تعريفية مختصرة اختيارية (٤ خطوات) تمرّ على أهم أقسام المنصة، وتنتقل بين الصفحات تلقائيًا.
   تظهر في أول دخول فقط، ويمكن إعادتها من أسفل الصفحة. لا تغيّر تقدم الطالبة ولا آخر موضع لها. */
window.Tour = (() => {
  const KEY = 'ahl-albaqarah-staging-tour', LAST = 'ahl-albaqarah-staging-last';
  const mob = () => innerWidth <= 900;
  const q = s => document.querySelector(s);
  const up = (s, sel) => { const e = q(s); return e ? (sel ? e.closest(sel) : e.parentElement) : null; };
  const R = () => App.rub;

  /* nav: القسم الذي يجب فتحه قبل الخطوة. el: العنصر المميَّز (بدونه تظهر الرسالة في المنتصف) */
  const HOME = { k: 'home', go: () => App.go('home') };
  const AYA = { k: 'aya', go: () => App.go('hifz', { verse: R().from }) };
  const QUIZ = { k: 'quiz', go: () => App.go('quiz') };
  const REV = { k: 'review', go: () => App.go('review') };

  const STEPS = [
    { s: 'أهلًا بكِ', nav: HOME, el: () => q('.steps'), t: 'أهلًا بكِ في رحلة أهل البقرة', d: 'تحفظين سورة البقرة ربعًا ربعًا بخمس خطوات مرتبة، والمقترحة لكِ الآن مميزة دائمًا.' },
    { s: 'الحفظ', nav: AYA, el: () => up('#hide'), t: 'احفظي الآية', d: 'استمعي وكرري، ثم أخفي الآية وسمّعي من حفظك. كل أدوات الحفظ الأخرى في الشريط العلوي.' },
    { s: 'الاختبارات', nav: QUIZ, el: () => q('.qgrid'), t: 'اختبري نفسك', d: 'بعد التكرار والإخفاء: النجاح مرة يجعل الآية «محفوظة»، والنجاح في يومين مختلفين يجعلها «متقنة».' },
    { s: 'تقدمي وحسابي', nav: REV, el: () => q('#view .stats') || q('#view .card.empty'), t: 'تقدمك وحسابك', d: 'من «تقدمي» تتابعين أرقامك وآيات المراجعة، ومن «حسابي» حلقتك وواجبك وشهاداتك. الشريط السفلي فيه أربعة أقسام فقط.' }
  ];

  let i = 0, box, nav = '', saved = null, busy = false;

  function close(done) {
    if (!box) return;
    box.remove(); box = null;
    document.removeEventListener('keydown', key, true);
    removeEventListener('resize', place);
    removeEventListener('scroll', place);
    if (done) try { localStorage.setItem(KEY, '1'); } catch (e) {}
    /* إرجاع آخر موضع كما كان قبل الجولة، ثم العودة للرئيسية */
    try { saved === null ? localStorage.removeItem(LAST) : localStorage.setItem(LAST, saved); } catch (e) {}
    nav = ''; App.go('home');
  }
  function key(e) {
    const m = document.getElementById('modal'); if (m && !m.hidden) return; /* نافذة الرأي مفتوحة فوق الجولة */
    if (e.key === 'Escape') close(true);
    else if (e.key === 'ArrowLeft') go(1);
    else if (e.key === 'ArrowRight') go(-1);
  }
  function go(d) { if (busy) return; const n = i + d; if (n < 0) return; if (n >= STEPS.length) return close(true); i = n; show(d); }

  function place() {
    if (!box) return;
    const s = STEPS[i], t = s.el && s.el(), hole = box.querySelector('.tour-hole'), tip = box.querySelector('.tour-tip');
    const tw = Math.min(380, innerWidth - 24);
    tip.style.width = tw + 'px';
    const th = tip.offsetHeight;
    if (!t) {
      Object.assign(hole.style, { top: innerHeight / 2 + 'px', left: innerWidth / 2 + 'px', width: '0px', height: '0px', outlineWidth: '0px' });
      Object.assign(tip.style, { top: Math.max(8, (innerHeight - th) / 2) + 'px', left: (innerWidth - tw) / 2 + 'px' });
      return;
    }
    hole.style.outlineWidth = '';
    const r = t.getBoundingClientRect(), pad = 6;
    let top = Math.max(4, r.top - pad), bot = Math.min(innerHeight - 4, r.bottom + pad);
    let left = Math.min(innerWidth - tw - 12, Math.max(12, r.left + r.width / 2 - tw / 2)), y;
    if (mob()) {
      /* على الموبايل: الشرح ثابت أسفل الشاشة، والعنصر المميَّز فوقه دون تداخل */
      left = 12; tip.style.width = innerWidth - 24 + 'px';
      const th2 = tip.offsetHeight;
      if (s.bottom) y = Math.max(8, top - th2 - 12);
      else if (r.top > innerHeight - th2 - 60) { y = 8; top = Math.max(top, y + th2 + 10); } /* عنصر في آخر الصفحة: الشرح أعلاه */
      else { y = innerHeight - th2 - 8; bot = Math.min(bot, y - 10); }
    } else if (top + (bot - top) + 12 + th < innerHeight - 8) y = bot + 12;
    else if (top - th - 12 > 8) y = top - th - 12;
    else if (r.left - tw - 28 > 0) { left = r.left - tw - 20; y = Math.min(innerHeight - th - 12, Math.max(12, (top + bot) / 2 - th / 2)); }
    else if (innerWidth - r.right - tw - 28 > 0) { left = r.right + 20; y = Math.min(innerHeight - th - 12, Math.max(12, (top + bot) / 2 - th / 2)); }
    else { y = innerHeight - th - 16; bot = Math.min(bot, y - 10); }
    Object.assign(hole.style, { top: top + 'px', left: r.left - pad + 'px', width: r.width + pad * 2 + 'px', height: Math.max(0, bot - top) + 'px' });
    Object.assign(tip.style, { top: y + 'px', left: left + 'px' });
  }

  function render(d) {
    const s = STEPS[i], t = s.el && s.el();
    if (s.el && !t) { /* عنصر غير موجود (مثلًا ربع بلا محتوى بعد): تخطيه */
      const n = i + (d < 0 ? -1 : 1);
      if (n >= STEPS.length) return close(true);
      if (n >= 0) { i = n; return show(d); }
    }
    if (t && !(mob() && s.bottom)) {
      const big = t.getBoundingClientRect().height > innerHeight * .55;
      if (mob() || big || s.tall) { t.scrollIntoView({ block: 'start' }); window.scrollBy(0, -12); }
      else t.scrollIntoView({ block: 'center' });
    }
    const last = i === STEPS.length - 1;
    box.querySelector('.tour-tip').innerHTML = `
      <p class="tour-n"><span>${s.s}</span><span>${UI.ar(i + 1)} / ${UI.ar(STEPS.length)}</span></p>
      <div class="tour-bar"><i style="width:${(i + 1) / STEPS.length * 100}%"></i></div>
      <h3>${s.t}</h3><p>${s.d}</p>
      <div class="row">
        ${i ? '<button class="btn" data-t="prev">السابق</button>' : ''}
        <button class="btn pri" data-t="next">${last ? 'ابدئي الآن' : i === 0 ? 'ابدئي الجولة' : 'التالي'}</button>
        <span class="sp"></span>
        ${last ? '' : `<button class="btn sm" data-t="skip">${i === 0 ? 'لاحقًا' : 'تخطي'}</button>`}
      </div>
      <div class="tour-fb">
        <button type="button" class="lnk" data-fb>رأيك يهمنا</button>
        <button type="button" class="lnk" data-err="${UI.esc(`الجولة التعريفية · خطوة ${UI.ar(i + 1)} (${s.t})`)}" data-kind="أخرى">${UI.icon('flag')} أبلغي عن خطأ</button>
      </div>`;
    requestAnimationFrame(() => { place(); requestAnimationFrame(place); });
    setTimeout(place, 400); /* بعد تحميل الصور أو تغيّر التخطيط */
    box.querySelector('[data-t=next]').focus({ preventScroll: true });
  }

  function show(d = 1) {
    if (!box) return;
    const s = STEPS[i];
    if (s.nav.k !== nav) {
      nav = s.nav.k; busy = true;
      box.querySelector('.tour-tip').style.visibility = 'hidden';
      s.nav.go();
      setTimeout(() => { busy = false; if (!box) return; box.querySelector('.tour-tip').style.visibility = ''; render(d); }, 450);
    } else render(d);
  }

  function start() {
    if (box) return;
    try { saved = localStorage.getItem(LAST); } catch (e) { saved = null; }
    i = 0; nav = '';
    box = document.createElement('div'); box.className = 'tour'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'جولة تعريفية');
    box.innerHTML = '<div class="tour-hole"></div><div class="tour-tip"></div>';
    box.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; const a = b.dataset.t; a === 'next' ? go(1) : a === 'prev' ? go(-1) : close(true); };
    document.body.appendChild(box);
    document.addEventListener('keydown', key, true);
    addEventListener('resize', place);
    addEventListener('scroll', place, { passive: true });
    setTimeout(() => show(1), 120);
  }
  const seen = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return true; } };
  const dismiss = () => { try { localStorage.setItem(KEY, '1'); } catch (e) {} };
  /* اختيارية: لا تظهر وحدها؛ دعوتها في الرئيسية وزرها في أسفل الصفحة */
  function auto() {}
  return { start, auto, seen, dismiss, steps: STEPS.length };
})();
