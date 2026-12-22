/* صفحات الحساب: «حلقتي» للطالبة، و«حلقاتي» للمعلمة، و«الإدارة» للمشرفة.
   كل الأرقام هنا محسوبة من السجلات الفعلية على الخادم فقط. */
{
  const { $, $$, ar, pct, rng, esc } = UI;
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const dayOf = iso => { if (!iso) return ''; if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso; const d = new Date(iso); return isNaN(d) ? '' : d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const dfmt = s => s ? UI.dateAr(dayOf(s)) : '';
  const tfmt = iso => { const d = new Date(iso); return isNaN(d) ? '' : dfmt(iso) + ' · <bdi class="bnum">' + ar(pad(d.getHours())) + ':' + ar(pad(d.getMinutes())) + '</bdi>'; };
  const rel = iso => iso ? UI.ago(dayOf(iso)) : '';
  const STAT = ['حاضرة', 'متأخرة', 'غائبة', 'معتذرة'];
  const STC = { 'حاضرة': 'ok', 'متأخرة': 'late', 'غائبة': 'abs', 'معتذرة': 'exc' };
  const ORD = () => App.ORD;
  const loginOf = u => [u.phone ? `<span dir="ltr">${esc(u.phone)}</span>` : '', u.username ? `<span dir="ltr">${esc(u.username)}</span>` : ''].filter(Boolean).join(' أو ');
  const busy = el => { el.innerHTML = `${Auth.bar()}${UI.skel()}`; };
  const failBox = (el, r) => { el.innerHTML = `${Auth.bar()}<div class="card"><p class="alert">${esc(r.error || 'حدث خطأ.')}</p><button class="btn" id="again">إعادة المحاولة</button></div>`; $('#again', el).onclick = () => render(); };
  const alive = el => el.isConnected && el.dataset.tk;
  const render = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  const field = (label, inner, hint) => `<label class="fld"><span>${label}</span>${inner}${hint ? `<small>${hint}</small>` : ''}</label>`;
  const err = (box, m) => { const e = $('.alert', box); e.textContent = m; e.hidden = false; };
  /* زر الإرسال مقفول حتى يصح الإدخال، ومقفول أثناء الحفظ حتى لا يتكرر الطلب */
  const guard = (form, valid) => {
    const btn = form.querySelector('button.pri') || form.querySelector('button[type=submit]') || form.querySelector('button:not([type=button])');
    if (!btn) return;
    const upd = () => { btn.disabled = !valid(); };
    form.addEventListener('input', upd); form.addEventListener('change', upd); upd();
    form.addEventListener('submit', () => { if (valid()) { btn.disabled = true; btn.dataset.t = btn.textContent; btn.textContent = 'جارٍ الحفظ…'; setTimeout(() => { btn.textContent = btn.dataset.t; upd(); }, 4000); } }, true);
  };
  const role = () => Auth.user ? Auth.user.role : '';

  /* بطاقة الإنجاز المختصر */
  function progressHtml(s) {
    if (!s || !s.rubs || !s.rubs.length) return '<p class="mute">لم تسجّل تقدمًا في الحفظ بعد.</p>';
    return `<div class="kpis">
        <span><b>${ar(s.saved)}</b>آية محفوظة</span><span><b>${ar(s.master)}</b>متقنة</span><span><b>${ar(s.review)}</b>تحتاج مراجعة</span></div>
      <div class="rbars">${s.rubs.map(r => `<div class="rbar"><span>الربع ${ORD()[r.id - 1]}</span><i><b style="width:${Math.round(r.done / r.total * 100)}%"></b></i><small>${ar(r.done)} من ${ar(r.total)}</small></div>`).join('')}</div>
      ${s.quizzes && s.quizzes.length ? `<h4>آخر الاختبارات</h4><ul class="plain">${s.quizzes.map(q => `<li>${esc(q.name || 'اختبار')}: <b>${ar(q.ok)} من ${ar(q.total)}</b> <small class="mute">${dfmt(q.date)}</small></li>`).join('')}</ul>` : ''}`;
  }
  const attCounts = list => { const c = {}; STAT.forEach(s => c[s] = 0); list.forEach(a => { if (c[a.status] !== undefined) c[a.status]++; }); return c; };
  const attLine = list => { if (!list.length) return '<p class="mute">لم يُسجَّل حضور بعد.</p>'; const c = attCounts(list); return `<p class="att-sum">${STAT.map(s => `<span class="att att-${STC[s]}">${s}: ${ar(c[s])}</span>`).join('')}</p>`; };

  /* ================= التقارير ================= */
  const KIND = { 'new': 'حفظ جديد', review: 'مراجعة', before: 'محفوظ قبل المنصة' };
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const lastMonth = () => { const d = new Date(); return [ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1)), ymd(new Date(d.getFullYear(), d.getMonth(), 0))]; };
  const thisMonth = () => { const d = new Date(); return [ymd(new Date(d.getFullYear(), d.getMonth(), 1)), today()]; };
  /* واتساب يُفتح والرسالة جاهزة، والمعلمة تختار محادثة الطالبة بنفسها (بدون رقم ولا كود دولة).
     الرسالة عبر api.whatsapp.com/send لأن تحويلة wa.me تُفسد الإيموجي على الكمبيوتر فتظهر علامات استفهام. */
  const WA = 'https://wa.me/';
  const isMobile = () => { const ua = navigator.userAgentData; return ua ? ua.mobile : /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)); };
  const waUrl = text => text ? 'https://api.whatsapp.com/send?text=' + encodeURIComponent(text) : WA;
  const rangeBar = (id, f, t) => `<div class="rng" id="${id}">
      ${field('من', `<input class="inp sm" type="date" data-r="f" value="${f}" max="${today()}">`)}${field('إلى', `<input class="inp sm" type="date" data-r="t" value="${t}" max="${today()}">`)}
      <span class="row"><button type="button" class="btn sm" data-q="day">اليوم</button><button type="button" class="btn sm" data-q="last">الشهر الماضي</button><button type="button" class="btn sm" data-q="this">هذا الشهر</button></span></div>`;
  function wireRange(box, go) {
    const f = $('[data-r=f]', box), t = $('[data-r=t]', box);
    const run = () => { if (f.value && t.value && f.value <= t.value) go(f.value, t.value); };
    f.onchange = run; t.onchange = run;
    $('[data-q=day]', box).onclick = () => { f.value = t.value = today(); run(); };
    $('[data-q=last]', box).onclick = () => { [f.value, t.value] = lastMonth(); run(); };
    $('[data-q=this]', box).onclick = () => { [f.value, t.value] = thisMonth(); run(); };
  }
  /* رسالة الواتساب بقالب الأكاديمية: تُملأ من السجلات الفعلية، والمعلمة تراجعها وتعدّلها قبل الإرسال.
     أي سطر فارغ لا يظهر في الرسالة (لا نكتب بيانات غير مسجّلة). */
  const MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const dMsg = s => { const [, m, d] = String(s).split('-').map(Number); return d + ' ' + MON[m - 1]; };
  const lines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
  function msgFields(r, teacher) {
    const recs = k => r.records.filter(x => x.kind === k).sort((a, b) => a.date < b.date ? -1 : 1);
    const g = r.notes.find(n => n.grade);
    const hw = r.homework.length ? r.homework[r.homework.length - 1] : r.lastHomework;
    return {
      teacher: teacher || '', student: r.user.name,
      no: r.sessionNo ? 'حلقة ' + r.sessionNo : '',
      date: r.from === r.to ? dMsg(r.to) : 'من ' + dMsg(r.from) + ' إلى ' + dMsg(r.to),
      dur: localStorage.getItem('ab-staging-dur') || '',
      taken: recs('new').map(x => `سورة البقرة من ${x.from}: ${x.to}${x.note ? ' (' + x.note + ')' : ''}`).join('\n'),
      next: hw ? hw.text : '',
      review: recs('review').map(x => `مراجعة سورة البقرة من ${x.from}: ${x.to}${x.note ? ' (' + x.note + ')' : ''}`).join('\n'),
      grade: g ? g.grade : ''
    };
  }
  function msgText(f) {
    const L = ['🎈 أكاديمية رحلة أهل البقرة 🎈'];
    if (f.teacher) L.push(`🌸 اسم المعلمة: ${f.teacher}`);
    L.push(`🌸 اسم الطالبة: ${f.student}`);
    const nd = [f.no ? `*${f.no}*` : '', f.date].filter(Boolean).join(' |  ');
    if (nd) L.push(`🌸 ${f.no ? 'رقم الحلقة' : 'التاريخ'}: ${nd}`);
    if (f.dur) L.push(`🌸 مدة الحلقة: ${f.dur}`);
    if (lines(f.taken).length) { L.push('💐 ما تم أخذه في الحلقة: '); lines(f.taken).forEach(x => L.push('• ' + x)); }
    if (lines(f.next).length) { L.push('🎀 المطلوب للحلقة القادمة: '); lines(f.next).forEach(x => L.push('• ' + x)); }
    lines(f.review).forEach(x => L.push('🔗 ' + x));
    if (f.grade) L.push(` _🌷 تقييم الآداء: *${f.grade}* `);
    L.push('🌸 يُرجى الاستماع إلى تلاوة الشيخ الحصري للمقرر.', '', '🤍 اللهم اجعل القرآن العظيم ربيع قلوبنا ونور صدورنا، وارزقنا حفظه وفهمه والعمل به. 🤍');
    return L.join('\n');
  }
  /* نافذة تجهيز الرسالة: الحقول مملوءة من السجلات وقابلة للتعديل، مع معاينة حيّة */
  function waCompose(r, teacher, back) {
    const f = msgFields(r, teacher);
    const ta = (k, l, h) => field(l, `<textarea class="inp" data-m="${k}" rows="2">${esc(f[k])}</textarea>`, h);
    const inp = (k, l, h) => field(l, `<input class="inp" data-m="${k}" value="${esc(f[k])}">`, h);
    UI.modal(`<form id="mForm" class="frm" novalidate><h3>رسالة واتساب لـ${esc(r.user.name)}</h3>
      <p class="mute sm">الحقول مملوءة من السجلات، راجعيها وعدّليها. الحقل الفارغ لا يظهر في الرسالة.</p>
      <div class="grid3">${inp('no', 'رقم الحلقة', r.sessionNo ? 'حسب أيام الحضور المسجّلة' : 'لا يوجد حضور مسجّل')}${inp('date', 'التاريخ')}${inp('dur', 'مدة الحلقة', 'مثال: 1 ساعة')}</div>
      ${ta('taken', 'ما تم أخذه في الحلقة', 'كل سطر = بند')}${ta('next', 'المطلوب للحلقة القادمة', 'كل سطر = بند')}${ta('review', 'المراجعة', 'كل سطر = بند')}${inp('grade', 'تقييم الأداء', 'مثال: ممتازة اللهم بارك')}
      <h4>شكل الرسالة</h4><pre class="wa-prev" id="mPrev"></pre>
      <div class="row wrap"><button type="button" class="btn pri" id="mSend">إرسال على واتساب</button><button type="button" class="btn" id="mCopy">نسخ النص</button><button type="button" class="btn" id="mBack">رجوع</button></div>
      <p class="mute sm" id="mHint">${isMobile() ? `سيفتح واتساب والرسالة جاهزة، اختاري محادثة ${esc(r.user.name)} ثم اضغطي إرسال.` : `على الكمبيوتر: تُنسخ الرسالة ويُفتح واتساب، افتحي محادثة ${esc(r.user.name)} واضغطي Ctrl+V ثم إرسال.`}</p>
      <p class="cert-msg" id="mMsg" hidden></p></form>`);
    const cur = () => { $$('[data-m]').forEach(x => { f[x.dataset.m] = x.value.trim(); }); return f; };
    const show = () => { $('#mPrev').textContent = msgText(cur()); };
    $$('[data-m]').forEach(x => x.addEventListener('input', show)); show();
    $('#mSend').onclick = async () => {
      cur(); if (f.dur) localStorage.setItem('ab-staging-dur', f.dur);
      const t = msgText(f);
      if (isMobile()) { window.open(waUrl(t), '_blank', 'noopener'); return; }
      /* الكمبيوتر: واتساب ديسكتوب يُفسد الإيموجي القادمة من الرابط، فننسخ الرسالة لتُلصق كما هي (النسخ يبدأ قبل فتح واتساب) */
      const copied = navigator.clipboard ? navigator.clipboard.writeText(t).then(() => true, () => false) : Promise.resolve(false);
      window.open(WA, '_blank', 'noopener');
      const m = $('#mMsg'); m.hidden = false;
      m.textContent = (await copied) ? `✅ تم نسخ الرسالة. في واتساب افتحي محادثة ${r.user.name} واضغطي Ctrl+V (أو كليك يمين ← لصق) ثم إرسال.` : 'تعذّر النسخ تلقائيًا: اضغطي «نسخ النص» ثم الصقي الرسالة في محادثة الطالبة.';
    };
    $('#mCopy').onclick = () => copyText(msgText(cur()));
    $('#mBack').onclick = back;
  }
  /* عرض تقرير طالبة (للمعلمة والطالبة) */
  function reportHtml(r) {
    const a = r.attendance, srcNew = [r.newPlatform ? `${ar(r.newPlatform)} من اختبارات المنصة` : '', r.newTeacher ? `${ar(r.newTeacher)} من سجل المعلمة` : ''].filter(Boolean).join(' · ');
    return `<div class="rep">
      <div class="kpis"><span><b>${ar(r.newVerses)}</b>آية حفظ جديد</span><span><b>${ar(r.reviewVerses)}</b>آية مراجعة مع المعلمة</span><span><b>${a.pct == null ? '—' : pct(a.pct)}</b>نسبة الحضور</span><span><b>${r.quizzes.count ? ar(r.quizzes.ok) + '/' + ar(r.quizzes.total) : '—'}</b>إجابات الاختبارات</span></div>
      ${srcNew ? `<p class="mute sm">مصدر الحفظ الجديد: ${srcNew} (الآية المكرّرة تُحسب مرة واحدة).</p>` : ''}
      ${r.beforeVerses ? `<p class="mute sm">محفوظ قبل المنصة (سجّلته المعلمة): ${ar(r.beforeVerses)} آية.</p>` : ''}
      ${r.now ? `<p class="mute sm">الآن في المنصة: ${ar(r.now.saved)} آية محفوظة، ${ar(r.now.master)} متقنة، ${ar(r.now.review)} تحتاج مراجعة.</p>` : ''}
      ${r.records.length ? `<h4>سجل التسميع في الفترة</h4><ul class="plain recs">${r.records.map(x => `<li><span class="chip">${KIND[x.kind]}</span> الآيات ${rng(x.from, x.to)} <small class="mute">${dfmt(x.date)}${x.note ? ' · ' + esc(x.note) : ''}</small></li>`).join('')}</ul>` : ''}
      ${r.quizzes.count ? `<h4>الاختبارات (${ar(r.quizzes.count)})</h4><ul class="plain">${r.quizzes.list.map(q => `<li>${esc(q.name || 'اختبار')}: <b>${ar(q.ok)} من ${ar(q.total)}</b> <small class="mute">${dfmt(q.date)}</small></li>`).join('')}</ul>` : ''}
      <h4>الحضور</h4>${a.days ? `<p class="att-sum">${STAT.map(x => `<span class="att att-${STC[x]}">${x}: ${ar(a.counts[x])}</span>`).join('')}</p>` : '<p class="mute">لا يوجد حضور مسجّل في الفترة.</p>'}
      ${r.notes.length ? `<h4>ملاحظات المعلمة</h4><ul class="notes">${r.notes.map(n => `<li>${n.grade ? `<span class="grade">${esc(n.grade)}</span>` : ''}<p>${esc(n.note)}</p><small>${esc(n.by)} · ${dfmt(n.date)}</small></li>`).join('')}</ul>` : ''}
      ${r.homework.length ? `<h4>الواجبات</h4><ul class="hw">${r.homework.map(h => `<li><p>${esc(h.text)}</p>${h.due ? `<small>التسليم: ${dfmt(h.due)}</small>` : ''}</li>`).join('')}</ul>` : ''}
      <p class="mute sm">كل الأرقام من السجلات الفعلية في الفترة${r.trackingSince ? ` · أول تسجيل لهذه الطالبة: ${dfmt(r.trackingSince)}` : ''}.</p></div>`;
  }
  /* نافذة تقرير طالبة مع الفترة والإرسال */
  function openReport(u, back, teacher) {
    const [f0, t0] = lastMonth();
    UI.modal(`<div class="repw"><h3>تقرير ${esc(u.name)}</h3>${rangeBar('rngS', f0, t0)}<div id="repB">${UI.skel()}</div>
      <div class="row wrap rep-act no-print"><button class="btn pri" id="rWa">تجهيز رسالة واتساب</button>${back ? '<button class="btn" id="rBack">رجوع</button>' : ''}</div></div>`);
    let cur = null;
    const go = async (f, t) => {
      $('#repB').innerHTML = UI.skel();
      const r = await Auth.call('report', { userId: u.id, from: f, to: t });
      if (!r.ok) { $('#repB').innerHTML = `<p class="alert">${esc(r.error)}</p><button class="btn" id="repRetry">إعادة المحاولة</button>`; $('#repRetry').onclick = () => go(f, t); return; }
      cur = r.report; $('#repB').innerHTML = reportHtml(cur);
    };
    wireRange($('#rngS'), go); go(f0, t0);
    $('#rWa').onclick = () => { if (cur) waCompose(cur, teacher, () => openReport(u, back, teacher)); };
    if (back) $('#rBack').onclick = back;
  }
  async function copyText(t) { try { await navigator.clipboard.writeText(t); App.toast('تم نسخ التقرير'); } catch (e) { App.toast('تعذّر النسخ، حدّدي النص من المعاينة وانسخيه'); } }

  /* ================= الشهادات ================= */
  function certForm(u, done) {
    UI.modal(`<form id="cForm" class="frm" novalidate><h3>شهادة تقدير لـ${esc(u.name)}</h3>
      ${field('سبب الشهادة', `<textarea class="inp" id="cReason" rows="4" maxlength="300" placeholder="اكتبي بأسلوبك سبب منح الشهادة"></textarea>`, 'تكتبه المعلمة بنفسها، ويظهر في الشهادة كما هو.')}
      ${field('التاريخ', `<input class="inp sm" type="date" id="cDate" value="${today()}">`)}
      <div class="cprev"><canvas id="cPrev" width="1491" height="1055" aria-label="معاينة الشهادة"></canvas></div>
      <p class="alert" hidden></p>
      <div class="row"><button class="btn pri">حفظ الشهادة وإرسالها</button><button type="button" class="btn" id="cCancel">إلغاء</button></div></form>`);
    const prev = async () => {
      if (!$('#cReason')) return;
      const cv = await Cert.draw({ student: u.name, reason: $('#cReason').value || 'سبب الشهادة يظهر هنا كما تكتبينه', date: $('#cDate').value || today(), by: Auth.user.name, no: 'AB-0000-0000' });
      const p = $('#cPrev'); if (!p) return; const g = p.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, p.width, p.height);
    };
    let tm; const later = () => { clearTimeout(tm); tm = setTimeout(prev, 250); };
    ['#cReason', '#cDate'].forEach(q => $(q).addEventListener('input', later));
    $('#cCancel').onclick = done;
    prev();
    guard($('#cForm'), () => $('#cReason').value.trim().length > 0 && !!$('#cDate').value);
    $('#cForm').onsubmit = async e => {
      e.preventDefault();
      const x = await Auth.call('addCert', { userId: u.id, reason: $('#cReason').value, date: $('#cDate').value });
      if (!x.ok) return err($('#cForm'), x.error);
      certSent(x.certificate, u, done);
    };
  }
  function certSent(c, u, done) {
    const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    $('#modalBody').innerHTML = `<h3>تم حفظ الشهادة ${esc(c.no)}</h3><div class="cprev"><canvas id="cShow" width="1491" height="1055"></canvas></div>
      <div class="row wrap"><button class="btn pri" id="cSh">إرسال على واتساب</button><button class="btn" id="cDl">تحميل الصورة</button><button class="btn" id="cOk">تم</button></div>
      <p class="cert-msg" id="cMsg" hidden></p>
      <p class="mute sm">${mobile ? '«إرسال على واتساب» يفتح المشاركة: اختاري واتساب ثم محادثة الطالبة، فتصلها الشهادة صورة.' : 'على الكمبيوتر: «إرسال على واتساب» ينسخ صورة الشهادة ويفتح واتساب. افتحي محادثة الطالبة واضغطي Ctrl+V (لصق) ثم إرسال.'}</p>`;
    const ready = Cert.png(c);
    Cert.draw(c).then(cv => { const p = $('#cShow'); if (p) { const g = p.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, p.width, p.height); } });
    const msg = t => { const m = $('#cMsg'); if (m) { m.innerHTML = t; m.hidden = false; } };
    $('#cSh').onclick = async () => {
      const r = await Cert.share(c, WA, ready);
      if (r === 'copied') msg('✅ تم نسخ صورة الشهادة. في واتساب افتحي محادثة الطالبة، ثم اضغطي <b>Ctrl+V</b> للّصق (أو كليك يمين ثم «لصق»)، وبعدها إرسال.');
      else if (r === 'download') msg('تم تحميل صورة الشهادة على جهازك. في واتساب افتحي محادثة الطالبة، واضغطي زر الإرفاق ثم صور، واختاري الصورة من التنزيلات.');
    };
    $('#cDl').onclick = () => Cert.save(c);
    $('#cOk').onclick = done;
  }

  /* ================= لوحتي (المعلمة) ولوحة الإدارة (المشرفة) ================= */
  const WEEK = 7 * 864e5;
  const lastSeen = s => [s.lastLogin, s.activeAt].filter(Boolean).map(t => new Date(t).getTime()).filter(n => !isNaN(n)).sort((a, b) => b - a)[0] || 0;
  const longDate = () => { try { return new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); } catch (e) { return dfmt(today()); } };
  /* نافذة اختيار طالبة (بحث بالاسم) */
  function pickStudent(students, groups, title, cb) {
    const gName = id => (groups.find(g => g.id === id) || {}).name || '';
    UI.modal(`<div class="pick"><h3>${esc(title)}</h3>
      <input class="inp" id="pkQ" placeholder="ابحثي باسم الطالبة" autocomplete="off">
      <ul class="pick-l" id="pkL"></ul></div>`);
    const draw = q => {
      const L = students.filter(s => !q || s.name.includes(q));
      $('#pkL').innerHTML = L.length ? L.map(s => `<li><button type="button" class="pick-b" data-pk="${esc(s.id)}"><b>${esc(s.name)}</b><small>${esc(gName(s.groupId))}</small></button></li>`).join('') : '<li class="mute">لا توجد نتائج.</li>';
      $$('[data-pk]').forEach(b => b.onclick = () => cb(students.find(s => s.id === b.dataset.pk)));
    };
    $('#pkQ').addEventListener('input', e => draw(e.target.value.trim())); draw(''); $('#pkQ').focus();
  }
  const quick = items => `<div class="qacts">${items.map(([k, i, t]) => `<button type="button" class="qact" data-qa="${k}">${UI.icon(i)}<span>${t}</span></button>`).join('')}</div>`;

  Views.dash = async el => {
    if (role() === 'student' || !Auth.user) return;
    const tk = el.dataset.tk = Math.random(), ck = 'ab-staging-dash:' + Auth.user.id;
    const paint = r => { ctxGroups = r.groups; return role() === 'admin' ? adminDash(el, r) : teacherDash(el, r); };
    /* سرعة: تظهر آخر لوحة محفوظة فورًا، ثم تتحدّث من الخادم */
    let shown = false;
    try { const c = JSON.parse(sessionStorage.getItem(ck) || 'null'); if (c && c.ok) { paint(c); shown = true; } } catch (e) {}
    if (!shown) busy(el);
    const r = await Auth.call('dash'); if (!alive(el) || el.dataset.tk != tk) return;
    if (!r.ok) { if (shown) { App.toast('تعذّر تحديث اللوحة، المعروض آخر نسخة محفوظة.'); return; } return failBox(el, r); }
    try { sessionStorage.setItem(ck, JSON.stringify(r)); } catch (e) {}
    return paint(r);
  };

  function followUps(r) {
    const now = Date.now();
    return r.students.map(s => {
      const seen = lastSeen(s), why = [];
      if (!seen) why.push('لم تدخل المنصة بعد'); else if (now - seen > WEEK) why.push('آخر نشاط ' + UI.ago(dayOf(new Date(seen).toISOString())));
      if (s.review) why.push(`${ar(s.review)} آية تحتاج مراجعة`);
      return { s, why, w: (s.review || 0) + (!seen ? 50 : now - seen > WEEK ? 30 : 0) };
    }).filter(x => x.why.length).sort((a, b) => b.w - a.w);
  }
  const fuHtml = (list, groups) => list.length ? `<ul class="fu">${list.slice(0, 12).map(({ s, why }) => `<li><span><b>${esc(s.name)}</b><small>${esc((groups.find(g => g.id === s.groupId) || {}).name || '')}</small></span><span class="fu-why">${why.map(w => `<i>${esc(w)}</i>`).join('')}</span><button type="button" class="btn sm" data-stu="${esc(s.id)}">التفاصيل</button></li>`).join('')}</ul>${list.length > 12 ? `<p class="mute sm">و${ar(list.length - 12)} طالبة أخرى.</p>` : ''}` : '<div class="empty-note"><b>كل الطالبات بخير</b><span>لا توجد متابعة مطلوبة الآن.</span></div>';

  function teacherDash(el, r) {
    const G = r.groups, S = r.students, fu = followUps(r);
    if (!G.length) { el.innerHTML = `${Auth.bar()}<div class="vh"><h2>لوحتي</h2></div><div class="card empty"><h3>لم تُسند إليكِ حلقة بعد</h3><p>تواصلي مع المشرفة لإضافة حلقتك.</p></div>`; return; }
    const g0 = (G.find(g => !g.todayAtt) || G[0]).id;
    el.innerHTML = `${Auth.bar()}<div class="vh"><div><h2>لوحتي</h2><p class="mute">${esc(longDate())}</p></div></div>
      <div class="card"><h3>إجراءات سريعة</h3>${quick([['att', 'calendar', 'تسجيل الحضور'], ['hw', 'scroll', 'إضافة واجب'], ['rec', 'book', 'سجل التسميع'], ['wa', 'call', 'رسالة واتساب'], ['cert', 'award', 'شهادة جديدة'], ['certs', 'award', 'كل الشهادات']])}</div>
      <h3 class="sec-h">حلقاتي اليوم</h3>
      <div class="gcards">${G.map(g => `<div class="card gcard">
          <div class="gc-h"><h4>${esc(g.name)}</h4><small>${ar(g.count)} طالبة</small></div>
          <p class="gc-st ${g.todayAtt ? 'ok' : 'wait'}">${g.todayAtt ? '✓ سُجّل حضور اليوم' : 'لم يُسجَّل حضور اليوم بعد'}${g.lastAtt && !g.todayAtt ? ` <small>· آخر حضور ${dfmt(g.lastAtt)}</small>` : ''}</p>
          <p class="gc-hw"><b>آخر واجب:</b> ${g.lastHw ? esc(g.lastHw.text) + (g.lastHw.due ? ` <small>(التسليم ${dfmt(g.lastHw.due)})</small>` : '') : '<span class="mute">لا يوجد</span>'}</p>
          <div class="row wrap"><button class="btn sm ${g.todayAtt ? '' : 'pri'}" data-go="${esc(g.id)}" data-tab="at">${g.todayAtt ? 'تعديل الحضور' : 'سجّلي الحضور'}</button><button class="btn sm" data-go="${esc(g.id)}" data-tab="hw">واجب جديد</button><button class="btn sm" data-go="${esc(g.id)}" data-tab="st">فتح الحلقة</button></div></div>`).join('')}</div>
      <div class="card"><h3>طالبات يحتجن متابعة</h3><p class="mute sm">من لم تدخل منذ أسبوع، ومن عندها آيات تحتاج مراجعة.</p>${fuHtml(fu, G)}</div>`;
    wireDash(el, r, g0);
  }

  function adminDash(el, r) {
    const G = r.groups, S = r.students, staff = r.staff || [], now = Date.now();
    const recent = S.filter(s => now - lastSeen(s) < WEEK).length, saved = S.reduce((n, s) => n + (s.saved || 0), 0);
    const noAtt = G.filter(g => !g.lastAtt || now - new Date(g.lastAtt + 'T12:00:00').getTime() > WEEK);
    const idleT = staff.filter(t => t.active && t.role === 'teacher' && (!t.lastLogin || now - new Date(t.lastLogin).getTime() > WEEK));
    const idleS = S.filter(s => now - lastSeen(s) > WEEK);
    const alerts = [
      noAtt.length ? `<li><b>${ar(noAtt.length)} حلقة لم يُسجَّل فيها حضور آخر ٧ أيام:</b> ${noAtt.map(g => `<a href="#teach" data-go="${esc(g.id)}" data-tab="at">${esc(g.name)}</a> <small>(${esc(g.teacher)})</small>`).join('، ')}</li>` : '',
      idleT.length ? `<li><b>${ar(idleT.length)} معلمة لم تدخل آخر ٧ أيام:</b> ${idleT.map(t => esc(t.name)).join('، ')}</li>` : '',
      idleS.length ? `<li><b>${ar(idleS.length)} طالبة لم تدخل آخر ٧ أيام.</b> <button type="button" class="linkbtn" data-adm="st">عرض الطالبات</button></li>` : ''
    ].filter(Boolean);
    el.innerHTML = `${Auth.bar()}<div class="vh"><div><h2>لوحة الإدارة</h2><p class="mute">${esc(longDate())}</p></div></div>
      <div class="tiles4">
        <div class="tile"><b>${ar(S.length)}</b><span>طالبة نشطة</span></div>
        <div class="tile"><b>${ar(staff.filter(t => t.role === 'teacher' && t.active).length)}</b><span>معلمة</span></div>
        <div class="tile"><b>${ar(G.length)}</b><span>حلقة</span></div>
        <div class="tile"><b>${ar(recent)}</b><span>دخلن آخر ٧ أيام</span></div>
        <div class="tile"><b>${ar(saved)}</b><span>آية محفوظة (مجموع الطالبات)</span></div></div>
      <div class="card"><h3>إجراءات سريعة</h3>${quick([['addT', 'users', 'إضافة معلمة'], ['addG', 'grid', 'إضافة حلقة'], ['addS', 'users', 'إضافة طالبة'], ['rep', 'chart', 'تقارير الحلقات'], ['cert', 'award', 'شهادة جديدة'], ['certs', 'award', 'كل الشهادات'], ['log', 'shield', 'سجل التعديلات']])}</div>
      <div class="card"><h3>تنبيهات</h3>${alerts.length ? `<ul class="alerts">${alerts.join('')}</ul>` : '<p class="mute">لا توجد تنبيهات. كل الحلقات نشطة.</p>'}</div>
      <div class="card"><h3>الحلقات اليوم</h3>${G.length ? `<div class="tbl-w"><table class="tbl"><thead><tr><th>الحلقة</th><th>المعلمة</th><th>الطالبات</th><th>حضور اليوم</th><th>آخر حضور</th><th></th></tr></thead><tbody>
        ${G.map(g => `<tr><td data-l="الحلقة"><b>${esc(g.name)}</b></td><td data-l="المعلمة">${esc(g.teacher)}</td><td data-l="الطالبات">${ar(g.count)}</td><td data-l="حضور اليوم">${g.todayAtt ? '<span class="att att-ok">سُجّل</span>' : '<span class="att att-exc">لم يُسجَّل</span>'}</td><td data-l="آخر حضور">${g.lastAtt ? dfmt(g.lastAtt) : '—'}</td><td><button class="btn sm" data-go="${esc(g.id)}" data-tab="st">فتح</button></td></tr>`).join('')}
        </tbody></table></div>` : '<p class="mute">لا توجد حلقات بعد. ابدئي بإضافة معلمة، ثم حلقة.</p>'}</div>
      <div class="card"><h3>طالبات يحتجن متابعة</h3>${fuHtml(followUps(r), G)}</div>`;
    wireDash(el, r, G[0] && G[0].id);
  }

  function wireDash(el, r, g0) {
    const back = () => Views.dash(el);
    $$('[data-go]', el).forEach(b => b.onclick = e => { e.preventDefault(); App.go('teach', { group: b.dataset.go, tab: b.dataset.tab }); });
    $$('[data-stu]', el).forEach(b => b.onclick = () => openStudent(b.dataset.stu, back));
    $$('[data-adm]', el).forEach(b => b.onclick = () => App.go('admin', { tab: b.dataset.adm }));
    const teacherOf = s => (r.groups.find(g => g.id === s.groupId) || {}).teacher || Auth.user.name;
    const A = {
      att: () => App.go('teach', { group: g0, tab: 'at' }),
      hw: () => App.go('teach', { group: g0, tab: 'hw' }),
      rec: () => pickStudent(r.students, r.groups, 'سجل التسميع لأي طالبة؟', s => openStudent(s.id, back)),
      wa: () => pickStudent(r.students, r.groups, 'رسالة واتساب لأي طالبة؟', async s => {
        $('#modalBody').innerHTML = UI.skel();
        const x = await Auth.call('report', { userId: s.id, from: today(), to: today() });
        if (!x.ok) { $('#modalBody').innerHTML = `<p class="alert">${esc(x.error)}</p>`; return; }
        waCompose(x.report, teacherOf(s), UI.closeModal);
      }),
      cert: () => pickStudent(r.students, r.groups, 'شهادة جديدة لأي طالبة؟', s => certForm(s, UI.closeModal)),
      addT: () => App.go('admin', { tab: 'tc' }), addG: () => App.go('admin', { tab: 'gr' }), addS: () => App.go('admin', { tab: 'st' }),
      rep: () => App.go('reports'), log: () => App.go('admin', { tab: 'lg' }), certs: () => App.go('certs')
    };
    $$('[data-qa]', el).forEach(b => b.onclick = () => A[b.dataset.qa] && A[b.dataset.qa]());
  }

  /* ================= الشهادات (المعلمة والمشرفة) ================= */
  let certG = '';
  Views.certs = async el => {
    if (role() === 'student' || !Auth.user) { el.innerHTML = '<p class="alert">هذه الصفحة للمعلمات والمشرفات.</p>'; return; }
    el.dataset.tk = Math.random(); busy(el);
    const r = await Auth.call('certs'); if (!alive(el)) return;
    if (!r.ok) return failBox(el, r);
    const back = () => Views.certs(el), G = r.groups || [];
    const L = r.certificates.filter(c => !certG || c.groupId === certG);
    el.innerHTML = `${Auth.bar()}<div class="vh"><div><h2>الشهادات</h2><p class="mute">كل الشهادات التي مُنحت لطالبات ${role() === 'admin' ? 'المنصة' : 'حلقاتك'}.</p></div><button class="btn pri" id="newCert">شهادة جديدة</button></div>
      ${G.length > 1 ? `<div class="gpick">${field('الحلقة', `<select class="inp" id="cgSel"><option value="">كل الحلقات</option>${G.map(g => `<option value="${esc(g.id)}" ${g.id === certG ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>`)}</div>` : ''}
      <div class="card">${L.length ? `<ul class="certs">${L.map((c, i) => `<li><b>${esc(c.title || c.reason)}</b><small>${esc(c.student)} · ${dfmt(c.date)} · ${esc(c.by)} · <span dir="ltr">${esc(c.no)}</span></small><span class="row"><button class="btn sm pri" data-cs="${i}">عرض وإرسال</button><button type="button" class="btn sm danger" data-cdel="${esc(c.id)}">حذف</button></span></li>`).join('')}</ul>` : '<div class="empty-note"><b>لا توجد شهادات بعد</b><span>اضغطي «شهادة جديدة» لمنح أول شهادة.</span></div>'}</div>`;
    if ($('#cgSel', el)) $('#cgSel', el).onchange = e => { certG = e.target.value; back(); };
    $('#newCert', el).onclick = async () => { const d = await Auth.call('dash'); if (!d.ok) return App.toast(d.error); pickStudent(d.students, d.groups, 'شهادة جديدة لأي طالبة؟', s => certForm(s, () => { UI.closeModal(); back(); })); };
    $$('[data-cs]', el).forEach(b => b.onclick = () => { const c = L[+b.dataset.cs]; UI.modal('<h3>الشهادة</h3>'); certSent(c, { id: c.userId, name: c.student }, UI.closeModal); });
    $$('[data-cdel]', el).forEach(b => b.onclick = async () => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'تأكيد الحذف'; return; }
      const x = await Auth.call('deleteCert', { id: b.dataset.cdel }); if (x.ok) back(); else App.toast(x.error);
    });
  };

  /* ================= تقارير الحلقات (المشرفة) ================= */
  Views.reports = async el => {
    if (role() !== 'admin') { el.innerHTML = '<p class="alert">هذه الصفحة للمشرفات فقط.</p>'; return; }
    el.dataset.tk = Math.random();
    const [f0, t0] = lastMonth();
    el.innerHTML = `${Auth.bar()}<div class="vh"><div><h2>تقارير الحلقات</h2><p class="mute">ملخص كل الحلقات في الفترة التي تختارينها، من السجلات الفعلية فقط.</p></div></div>
      <div class="card">${rangeBar('rngA', f0, t0)}<div id="aRep">${UI.skel()}</div></div>`;
    const go = async (f, t) => {
      const box = $('#aRep', el); box.innerHTML = UI.skel();
      const x = await Auth.call('allReport', { from: f, to: t }); if (!alive(el) || !$('#aRep', el)) return;
      if (!x.ok) { box.innerHTML = `<p class="alert">${esc(x.error)}</p><button class="btn" id="aRetry">إعادة المحاولة</button>`; $('#aRetry', box).onclick = () => go(f, t); return; }
      const G = x.groups, st = G.reduce((n, g) => n + g.students, 0), nv = G.reduce((n, g) => n + g.newVerses, 0), ad = G.reduce((n, g) => n + g.attDays, 0), ap = G.reduce((n, g) => n + (g.attPct == null ? 0 : g.attPct * g.attDays / 100), 0);
      box.innerHTML = `<div class="kpis"><span><b>${ar(G.length)}</b>حلقة</span><span><b>${ar(st)}</b>طالبة</span><span><b>${ar(nv)}</b>آية حفظ جديد</span><span><b>${ad ? pct(Math.round(ap / ad * 100)) : '—'}</b>نسبة الحضور</span></div>
        ${G.length ? `<div class="tbl-w"><table class="tbl"><thead><tr><th>الحلقة</th><th>المعلمة</th><th>الطالبات</th><th>حفظ جديد</th><th>مراجعة</th><th>الاختبارات</th><th>الحضور</th><th></th></tr></thead><tbody>
        ${G.map(g => `<tr><td data-l="الحلقة"><b>${esc(g.name)}</b></td><td data-l="المعلمة">${esc(g.teacher)}</td><td data-l="الطالبات">${ar(g.students)}</td><td data-l="حفظ جديد">${ar(g.newVerses)} آية</td><td data-l="مراجعة">${ar(g.reviewVerses)} آية</td><td data-l="الاختبارات">${ar(g.quizzes)}</td><td data-l="الحضور">${g.attPct == null ? '—' : pct(g.attPct)}</td><td><button class="btn sm" data-go="${esc(g.id)}">تقرير الحلقة</button></td></tr>`).join('')}
        </tbody></table></div>` : '<p class="mute">لا توجد حلقات.</p>'}`;
      $$('[data-go]', box).forEach(b => b.onclick = () => App.go('teach', { group: b.dataset.go, tab: 'rp' }));
    };
    wireRange($('#rngA', el), go); go(f0, t0);
  };

  /* ================= حلقتي (الطالبة) ================= */
  Views.halaqa = async el => {
    el.dataset.tk = Math.random(); busy(el);
    const r = await Auth.call('myHalaqa'); if (!alive(el)) return;
    if (!r.ok) return failBox(el, r);
    const g = r.group, s = Store.summary();
    el.innerHTML = `${Auth.bar()}
      <div class="vh"><h2>حلقتي</h2></div>
      ${g ? `<div class="card hal-h"><h2>${esc(g.name)}</h2><p>المعلمة: <b>${esc(g.teacher || '—')}</b></p></div>` : '<div class="card empty"><h3>لم تُضافي إلى حلقة بعد</h3><p>تواصلي مع المشرفة لإضافتك إلى حلقتك.</p></div>'}
      <div class="card"><h3>الواجب</h3>${r.homework.length ? `<ul class="hw">${r.homework.map(h => `<li><p>${esc(h.text)}</p>${h.due ? `<small>التسليم: ${dfmt(h.due)}</small>` : ''}</li>`).join('')}</ul>` : '<div class="empty-note"><b>لا يوجد واجب الآن</b><span>عندما تضيف معلمتك واجبًا سيظهر هنا.</span></div>'}</div>
      <div class="card"><h3>ملاحظات معلمتي</h3>${r.notes.length ? `<ul class="notes">${r.notes.map(n => `<li>${n.grade ? `<span class="grade">${esc(n.grade)}</span>` : ''}<p>${esc(n.note)}</p><small>${esc(n.by)} · ${dfmt(n.date)}</small></li>`).join('')}</ul>` : '<div class="empty-note"><b>لا توجد ملاحظات بعد</b><span>ملاحظات معلمتك ودرجاتك ستظهر هنا.</span></div>'}</div>
      <div class="card"><h3>حضوري</h3>${attLine(r.attendance)}${r.attendance.length ? `<ul class="att-list">${r.attendance.slice().sort((a, b) => b.date < a.date ? -1 : 1).slice(0, 12).map(a => `<li><span>${dfmt(a.date)}</span><span class="att att-${STC[a.status]}">${esc(a.status)}</span></li>`).join('')}</ul>` : ''}</div>
      <div class="card"><h3>إنجازي</h3>${progressHtml(s)}<p class="mute sm">يُحفظ تقدمك في حسابك تلقائيًا، وتراه معلمتك.</p></div>
      <div class="card"><h3>تقاريري</h3>${rangeBar('rngMe', ...lastMonth())}<div id="myRep">${UI.skel()}</div></div>
      <div class="card"><h3>شهاداتي</h3>${(r.certificates || []).length ? `<ul class="certs">${r.certificates.map((c, i) => `<li><b>${esc(c.title || c.reason)}</b><small>${dfmt(c.date)} · ${esc(c.by)} · <span dir="ltr">${esc(c.no)}</span></small><span class="row"><button class="btn sm" data-cv="${i}">عرض</button><button class="btn sm" data-cd="${i}">تحميل الصورة</button></span></li>`).join('')}</ul>` : '<div class="empty-note"><b>لا توجد شهادات بعد</b><span>واصلي الحفظ، وشهاداتك ستظهر هنا. بالتوفيق!</span></div>'}</div>`;
    const go = async (f, t) => {
      const box = $('#myRep', el); if (!box) return; box.innerHTML = UI.skel();
      const x = await Auth.call('myReport', { from: f, to: t }); if (!$('#myRep', el)) return;
      if (!x.ok) { box.innerHTML = `<p class="alert">${esc(x.error)}</p><button class="btn" id="myRetry">إعادة المحاولة</button>`; const rb = $('#myRetry', box); if (rb) rb.onclick = () => go(f, t); return; }
      box.innerHTML = reportHtml(x.report);
    };
    wireRange($('#rngMe', el), go); go(...lastMonth());
    $$('[data-cv]', el).forEach(b => b.onclick = async () => { const c = r.certificates[+b.dataset.cv]; UI.modal('<div class="cprev"><canvas id="cMine" width="1491" height="1055"></canvas></div><div class="row"><button class="btn pri" id="cMd">تحميل الصورة</button></div>'); const cv = await Cert.draw(c); $('#cMine').getContext('2d').drawImage(cv, 0, 0, 1491, 1055); $('#cMd').onclick = () => Cert.save(c); });
    $$('[data-cd]', el).forEach(b => b.onclick = () => Cert.save(r.certificates[+b.dataset.cd]));
  };

  /* ================= نوافذ الطالبة والحسابات (مشتركة) ================= */
  let ctxGroups = [];
  async function openStudent(id, after) {
    UI.modal(UI.skel());
    const r = await Auth.call('student', { id });
    if (!r.ok) { $('#modalBody').innerHTML = `<p class="alert">${esc(r.error)}</p>`; return; }
    const u = r.user;
    const gname = (ctxGroups.find(g => g.id === u.groupId) || {}).name || '';
    $('#modalBody').innerHTML = `<div class="stu">
      <h3>${esc(u.name)} ${u.active ? '' : '<span class="st st-review">موقوف</span>'}</h3>
      <p class="mute">${gname ? 'الحلقة: ' + esc(gname) + ' · ' : ''}الدخول: ${loginOf(u) || '—'}${u.email ? ' · Google: <span dir="ltr">' + esc(u.email) + '</span>' : ''}</p>
      <p class="mute sm">آخر دخول: ${u.lastLogin ? rel(u.lastLogin) : 'لم تدخل بعد'}${u.activeAt ? ' · آخر نشاط: ' + rel(u.activeAt) : ''}</p>
      <div class="seg tabs2 scrollx stu-tabs" role="tablist" aria-label="تفاصيل الطالبة">
        <button type="button" data-st="ov" class="on">نظرة عامة</button><button type="button" data-st="pr">التقدم</button><button type="button" data-st="nt">الملاحظات</button><button type="button" data-st="rc">التسميع</button><button type="button" data-st="ac">الحساب</button>
      </div>
      <section data-panel="ov">
        <h4>التقدم</h4>${progressHtml(u.summary)}
        <h4>الحضور</h4>${attLine(r.attendance)}
        <h4>التقارير والشهادات</h4>
        <div class="row wrap"><button class="btn pri sm" id="sRep">تقرير الطالبة</button><button class="btn sm" id="sCert">شهادة جديدة</button></div>
        ${r.certificates.length ? `<ul class="certs">${r.certificates.map((c, i) => `<li><b>${esc(c.title || c.reason)}</b><small>${dfmt(c.date)} · ${esc(c.by)} · <span dir="ltr">${esc(c.no)}</span></small><span class="row"><button class="btn sm" data-csend="${i}">إرسال</button><button type="button" class="btn sm danger" data-cdel="${esc(c.id)}">حذف</button></span></li>`).join('')}</ul>` : '<div class="empty-note"><b>لا توجد شهادات بعد</b><span>امنحيها أول شهادة من زر «شهادة جديدة».</span></div>'}
      </section>
      <section data-panel="pr" hidden>
        <h4>التقدم</h4>${progressHtml(u.summary)}
        <div class="danger-zone"><h4>تصحيح تقدم آية</h4>
        <form id="rvForm" class="frm" novalidate><div class="row wrap">${field('رقم الآية', `<input class="inp sm num" id="rvN" type="number" min="1" max="286" inputmode="numeric">`)}
          <button class="btn sm danger">إعادة ضبط حالة الآية</button></div>
          <p class="mute sm">تُحذف نتيجة اختبار هذه الآية فقط وترجع «لم تبدأ»، لتصحيح احتساب خاطئ.</p><p class="alert" hidden></p></form></div>
      </section>
      <section data-panel="nt" hidden>
      <h4>ملاحظة أو درجة جديدة</h4>
      <form id="nForm" class="frm" novalidate><textarea class="inp" id="nNote" rows="2" placeholder="مثال: أحسنتِ في تسميع الصفحة ٥، راجعي الآيات \u2066١٠–١٢\u2069"></textarea>
        <div class="row"><input class="inp sm" id="nGrade" placeholder="الدرجة (اختياري)" maxlength="20"><button class="btn pri">حفظ</button></div><p class="alert" hidden></p></form>
      ${r.notes.length ? `<ul class="notes">${r.notes.map(n => `<li>${n.grade ? `<span class="grade">${esc(n.grade)}</span>` : ''}<p>${esc(n.note)}</p><small>${esc(n.by)} · ${dfmt(n.date)} <button type="button" class="btn sm danger" data-delnote="${esc(n.id)}">حذف</button></small></li>`).join('')}</ul>` : '<div class="empty-note"><b>لا توجد ملاحظات بعد</b><span>أضيفي أول ملاحظة أو درجة من النموذج بالأعلى، وستظهر للطالبة في «حلقتي».</span></div>'}
      </section>
      <section data-panel="rc" hidden>
      <h4>سجل التسميع</h4>
      <form id="rForm" class="frm rec-f" novalidate>
        <div class="row wrap">${field('النوع', `<select class="inp" id="rKind"><option value="new">حفظ جديد</option><option value="review">مراجعة</option><option value="before">محفوظ قبل المنصة</option></select>`)}
          ${field('من آية', `<input class="inp sm num" id="rFrom" type="number" min="1" max="286" inputmode="numeric">`)}${field('إلى آية', `<input class="inp sm num" id="rTo" type="number" min="1" max="286" inputmode="numeric">`)}
          ${field('التاريخ', `<input class="inp sm" type="date" id="rDate" value="${today()}" max="${today()}">`)}</div>
        <div class="row wrap rub-q"><small class="mute">ربع كامل:</small>${App.index.rubs.map(x => `<button type="button" class="chip" data-rq="${x.from}-${x.to}" title="الآيات \u2066${ar(x.from)}–${ar(x.to)}\u2069">${ar(x.id)}</button>`).join('')}</div>
        <input class="inp" id="rNote" maxlength="300" placeholder="ملاحظة (اختياري)">
        <p class="alert" hidden></p><div class="row"><button class="btn pri sm">تسجيل</button></div></form>
      ${r.records.length ? `<ul class="plain recs">${r.records.map(x => `<li><span class="chip">${KIND[x.kind]}</span> الآيات ${rng(x.from, x.to)} <small class="mute">${dfmt(x.date)}${x.note ? ' · ' + esc(x.note) : ''}</small> <button type="button" class="btn sm danger" data-delrec="${esc(x.id)}">حذف</button></li>`).join('')}</ul>` : '<p class="mute sm">لا يوجد تسجيل بعد. سجّلي هنا ما سمّعته الطالبة معكِ، وما حفظته قبل المنصة.</p>'}
      </section>
      <section data-panel="ac" hidden>
        <h4>الحساب</h4>
        <div class="row wrap"><button class="btn sm" id="sEdit">تعديل البيانات</button><button class="btn sm" id="sPw">كلمة مرور جديدة</button>
          ${ctxGroups.length > 1 ? '<button class="btn sm" id="sMove">نقل لحلقة أخرى</button>' : ''}</div>
        <div class="danger-zone"><h4>منطقة الخطر</h4>
          <p class="mute sm">إيقاف الحساب يمنع الطالبة من الدخول، وتبقى بياناتها وتقدمها محفوظة ويمكن تفعيله لاحقًا.</p>
          <button class="btn sm ${u.active ? 'danger' : ''}" id="sAct">${u.active ? 'إيقاف الحساب' : 'تفعيل الحساب'}</button></div>
      </section></div>`;
    const reopen = () => { after && after(); openStudent(id, after); };
    $$('.stu-tabs button').forEach(b => b.onclick = () => {
      $$('.stu-tabs button').forEach(x => x.classList.toggle('on', x === b));
      $$('[data-panel]').forEach(s => { s.hidden = s.dataset.panel !== b.dataset.st; });
    });
    guard($('#nForm'), () => $('#nNote').value.trim() || $('#nGrade').value.trim());
    $('#nForm').onsubmit = async e => {
      e.preventDefault();
      const x = await Auth.call('addNote', { userId: id, note: $('#nNote').value, grade: $('#nGrade').value });
      if (!x.ok) return err($('#nForm'), x.error);
      App.toast('تم حفظ الملاحظة'); reopen();
    };
    $$('[data-delnote]').forEach(b => b.onclick = async () => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'تأكيد الحذف'; return; }
      const x = await Auth.call('deleteNote', { id: b.dataset.delnote }); if (x.ok) reopen(); else App.toast(x.error);
    });
    { const rb = $('#rvForm button'), ri = $('#rvN'); rb.disabled = true; ri.addEventListener('input', () => { const n = +ri.value; rb.disabled = !(n >= 1 && n <= 286); delete rb.dataset.sure; rb.textContent = 'إعادة ضبط حالة الآية'; }); }
    $('#rvForm').onsubmit = async e => {
      e.preventDefault();
      const b = $('#rvForm button.pri') || $('#rvForm button');
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'تأكيد إعادة الضبط؟'; return; }
      const x = await Auth.call('resetVerse', { userId: id, verse: +$('#rvN').value });
      if (!x.ok) return err($('#rvForm'), x.error);
      App.toast('تمت إعادة ضبط حالة الآية'); reopen();
    };
    $('#sEdit').onclick = () => userForm(u, reopen);
    $$('[data-rq]').forEach(b => b.onclick = () => { const [f, t] = b.dataset.rq.split('-'); $('#rFrom').value = f; $('#rTo').value = t; });
    guard($('#rForm'), () => { const f = +$('#rFrom').value, t = +$('#rTo').value; return f >= 1 && t >= f && t <= 286 && $('#rDate').value; });
    $('#rForm').onsubmit = async e => {
      e.preventDefault();
      const x = await Auth.call('addRecord', { userId: id, kind: $('#rKind').value, from: $('#rFrom').value, to: $('#rTo').value, date: $('#rDate').value, note: $('#rNote').value });
      if (!x.ok) return err($('#rForm'), x.error);
      App.toast('تم التسجيل'); reopen();
    };
    $$('[data-delrec]').forEach(b => b.onclick = async () => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'تأكيد الحذف'; return; }
      const x = await Auth.call('deleteRecord', { id: b.dataset.delrec }); if (x.ok) reopen(); else App.toast(x.error);
    });
    $('#sRep').onclick = () => openReport(u, () => openStudent(id, after), gname ? (ctxGroups.find(g => g.id === u.groupId) || {}).teacher || Auth.user.name : Auth.user.name);
    $('#sCert').onclick = () => certForm(u, reopen);
    $$('[data-csend]').forEach(b => b.onclick = () => { const c = r.certificates[+b.dataset.csend]; UI.modal('<h3>إرسال الشهادة</h3>'); certSent(c, u, reopen); });
    $$('[data-cdel]').forEach(b => b.onclick = async () => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'تأكيد الحذف'; return; }
      const x = await Auth.call('deleteCert', { id: b.dataset.cdel }); if (x.ok) reopen(); else App.toast(x.error);
    });
    $('#sPw').onclick = () => pwForm(u, reopen);
    if ($('#sMove')) $('#sMove').onclick = () => moveForm(u, reopen);
    $('#sAct').onclick = async () => {
      const b = $('#sAct');
      if (u.active && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'تأكيد الإيقاف؟ لن تستطيع الدخول'; return; }
      const x = await Auth.call('updateUser', { id, active: !u.active }); if (!x.ok) return App.toast(x.error);
      App.toast(u.active ? 'تم إيقاف الحساب' : 'تم تفعيل الحساب'); reopen();
    };
  }

  const genPw = () => { const c='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; const a=new Uint32Array(10); (window.crypto||{}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_,i)=>a[i]=Math.random()*1e9); return [...a].map(n=>c[n%c.length]).join(''); };
  const linkTxt = (u, pw) => `رحلة أهل البقرة\nالرابط: ${location.origin + location.pathname}\nاسم الدخول: ${u.phone || u.username}\nكلمة المرور: ${pw}`;
  function showCreds(u, pw, title, after) {
    const t = linkTxt(u, pw);
    $('#modalBody').innerHTML = `<h3>${title}</h3><p>أرسلي للطالبة (أو المعلمة) بيانات الدخول:</p>
      <textarea class="inp creds" id="crd" rows="4" readonly dir="rtl">${esc(t)}</textarea>
      <div class="row"><button class="btn pri" id="cpy">نسخ</button><button class="btn" id="cOk">تم</button></div>
      <p class="mute sm">احتفظي بها: لا يمكن عرض كلمة المرور مرة أخرى بعد إغلاق هذه النافذة، لكن يمكنكِ وضع كلمة جديدة في أي وقت.</p>`;
    $('#cpy').onclick = async () => { const a = $('#crd'); a.select(); try { await navigator.clipboard.writeText(t); App.toast('تم النسخ'); } catch (e) { App.toast('النص محدّد، انسخيه بـ Ctrl+C'); } };
    $('#cOk').onclick = () => { UI.closeModal(); after && after(); };
  }

  /* نموذج إنشاء أو تعديل حساب */
  function userForm(u, after, opts = {}) {
    const isNew = !u, staff = opts.staff || (u && u.role !== 'student');
    const gs = ctxGroups.filter(g => g.active !== false);
    UI.modal(`<form id="uForm" class="frm" novalidate>
      <h3>${isNew ? (staff ? 'إضافة معلمة أو مشرفة' : 'إضافة طالبة') : 'تعديل بيانات ' + esc(u.name)}</h3>
      ${field('الاسم', `<input class="inp" id="uName" value="${esc(u ? u.name : '')}" maxlength="80">`)}
      ${isNew && staff ? field('الدور', `<select class="inp" id="uRole"><option value="teacher">معلمة</option><option value="admin">مشرفة</option></select>`) : ''}
      ${!isNew && staff && role() === 'admin' && u.id !== Auth.user.id ? field('الدور', `<select class="inp" id="uRole"><option value="teacher" ${u.role === 'teacher' ? 'selected' : ''}>معلمة</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>مشرفة</option></select>`) : ''}
      ${!staff && isNew ? field('الحلقة', `<select class="inp" id="uGroup">${gs.map(g => `<option value="${esc(g.id)}" ${opts.groupId === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>`) : ''}
      <p class="fld-h">بيانات الدخول (واحدة منهما على الأقل):</p>
      ${field('رقم الموبايل', `<input class="inp" id="uPhone" dir="ltr" inputmode="tel" value="${esc(u ? u.phone : '')}">`, staff ? 'تدخل به المعلمة أو المشرفة' : 'تدخل به الطالبة')}
      ${field('اسم المستخدم', `<input class="inp" id="uUser" dir="ltr" autocapitalize="off" value="${esc(u ? u.username : '')}">`, 'حروف إنجليزية أو أرقام، مثل: maryam01')}
      ${isNew ? field('كلمة المرور', `<span class="pw"><input class="inp" id="uPw" type="password" dir="ltr" value="${genPw()}"><button type="button" class="pw-eye" data-show="uPw">إظهار</button><button type="button" class="pw-eye" data-copy="uPw">نسخ</button><button type="button" class="pw-eye" id="uGen">توليد أخرى</button></span>`, 'كلمة مرور قوية متولدة تلقائيًا، ويمكنك تغييرها (٨ على الأقل)') : ''}
      <p class="alert" hidden></p>
      <div class="row"><button class="btn pri">${isNew ? 'إنشاء الحساب' : 'حفظ'}</button><button type="button" class="btn" id="uCancel">إلغاء</button></div></form>`);
    if ($('#uGen')) $('#uGen').onclick = () => { $('#uPw').value = genPw(); }; wirePw();
    $('#uCancel').onclick = () => (isNew ? UI.closeModal() : after && after());
    guard($('#uForm'), () => $('#uName').value.trim() && ($('#uPhone').value.trim() || $('#uUser').value.trim()));
    $('#uForm').onsubmit = async e => {
      e.preventDefault();
      const d = { name: $('#uName').value, phone: $('#uPhone').value, username: $('#uUser').value, email: u ? u.email : '' };
      if ($('#uRole')) d.role = $('#uRole').value;
      let x;
      if (isNew) {
        d.password = $('#uPw').value; d.role = d.role || 'student';
        if (!staff) d.groupId = $('#uGroup') ? $('#uGroup').value : '';
        if (staff) d.mustChange = false;
        x = await Auth.call('createUser', d);
        if (!x.ok) return err($('#uForm'), x.error);
        return showCreds(x.user, d.password, 'تم إنشاء الحساب', after);
      }
      d.id = u.id; x = await Auth.call('updateUser', d);
      if (!x.ok) return err($('#uForm'), x.error);
      App.toast('تم الحفظ'); after && after();
    };
  }
  function wirePw() { $$('[data-show]').forEach(b => b.onclick = () => { const i = $('#' + b.dataset.show); i.type = i.type === 'password' ? 'text' : 'password'; b.textContent = i.type === 'password' ? 'إظهار' : 'إخفاء'; }); $$('[data-copy]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText($('#' + b.dataset.copy).value); App.toast('تم نسخ كلمة المرور'); } catch (e) { App.toast('تعذر النسخ التلقائي'); } }); }
  function pwForm(u, after) {
    UI.modal(`<form id="pForm" class="frm" novalidate><h3>كلمة مرور جديدة لـ${esc(u.name)}</h3>
      ${field('كلمة المرور الجديدة', `<span class="pw"><input class="inp" id="pPw" type="password" dir="ltr" value="${genPw()}"><button type="button" class="pw-eye" data-show="pPw">إظهار</button><button type="button" class="pw-eye" data-copy="pPw">نسخ</button><button type="button" class="pw-eye" id="pGen">توليد أخرى</button></span>`)}
      <p class="alert" hidden></p><div class="row"><button class="btn pri">حفظ</button><button type="button" class="btn" id="pCancel">إلغاء</button></div></form>`);
    $('#pGen').onclick = () => { $('#pPw').value = genPw(); }; wirePw();
    $('#pCancel').onclick = () => after && after();
    $('#pForm').onsubmit = async e => {
      e.preventDefault();
      const pw = $('#pPw').value, x = await Auth.call('resetPassword', { id: u.id, password: pw });
      if (!x.ok) return err($('#pForm'), x.error);
      showCreds(u, pw, 'تم تغيير كلمة المرور', after);
    };
  }
  function moveForm(u, after) {
    const gs = ctxGroups.filter(g => g.id !== u.groupId && g.active !== false);
    UI.modal(`<form id="mForm" class="frm" novalidate><h3>نقل ${esc(u.name)} لحلقة أخرى</h3>
      ${field('الحلقة الجديدة', `<select class="inp" id="mG">${gs.map(g => `<option value="${esc(g.id)}">${esc(g.name)}${g.teacher ? ' · ' + esc(g.teacher) : ''}</option>`).join('')}</select>`)}
      <p class="mute sm">تقدمها وملاحظاتها تنتقل معها، وسجل حضورها القديم يبقى محفوظًا.</p>
      <p class="alert" hidden></p><div class="row"><button class="btn pri">نقل</button><button type="button" class="btn" id="mCancel">إلغاء</button></div></form>`);
    $('#mCancel').onclick = () => after && after();
    $('#mForm').onsubmit = async e => {
      e.preventDefault();
      const x = await Auth.call('updateUser', { id: u.id, groupId: $('#mG').value });
      if (!x.ok) return err($('#mForm'), x.error);
      App.toast('تم النقل'); after && after();
    };
  }

  /* جدول الطالبات (يتحول لبطاقات على الموبايل) */
  function studentsTable(list, groupsById) {
    if (!list.length) return '<div class="empty-note"><b>لا توجد طالبات هنا بعد</b><span>أضيفي أول طالبة من زر «إضافة طالبة».</span></div>';
    return `<div class="tbl-w"><table class="tbl"><thead><tr><th>الطالبة</th>${groupsById ? '<th>الحلقة</th>' : ''}<th>المحفوظ</th><th>المتقن</th><th>للمراجعة</th><th>آخر اختبار</th><th>آخر نشاط</th><th></th></tr></thead><tbody>
      ${list.map(u => { const s = u.summary, q = s && s.quizzes && s.quizzes[0]; const last = u.activeAt || u.lastLogin; return `<tr class="${u.active ? '' : 'off'}">
        <td data-l="الطالبة"><b>${esc(u.name)}</b>${u.active ? '' : ' <span class="st st-review">موقوف</span>'}<small dir="ltr">${esc(u.phone || u.username)}</small></td>
        ${groupsById ? `<td data-l="الحلقة">${esc((groupsById[u.groupId] || {}).name || '—')}</td>` : ''}
        <td data-l="المحفوظ">${s ? ar(s.saved) + ' آية' : '—'}</td><td data-l="المتقن">${s ? ar(s.master) : '—'}</td><td data-l="للمراجعة">${s ? ar(s.review) : '—'}</td>
        <td data-l="آخر اختبار">${q ? `<bdi class="bnum">${ar(q.ok)}/${ar(q.total)}</bdi> <small>${esc(q.name || '')}</small>` : '—'}</td>
        <td data-l="آخر نشاط">${last ? rel(last) : 'لم تدخل بعد'}</td>
        <td><button class="btn sm" data-stu="${esc(u.id)}">التفاصيل</button></td></tr>`; }).join('')}
      </tbody></table></div>`;
  }

  /* ================= حلقاتي (المعلمة، والمشرفة أيضًا) ================= */
  let curG = null, curTab = 'st';
  try { curG = sessionStorage.getItem('ab-staging-curG') || null; } catch (e) {}
  Views.teach = async (el, params) => {
    if (role() === 'student' || !Auth.user) { el.innerHTML = '<p class="alert">هذه الصفحة للمعلمات والمشرفات.</p>'; return; }
    el.dataset.tk = Math.random(); busy(el);
    const knownG = (params && params.group) || curG;
    const groupP = knownG ? Auth.call('group', { groupId: knownG }) : null; /* بالتوازي بدل طلبين متتاليين */
    const r = await Auth.call('groups'); if (!alive(el)) return;
    if (!r.ok) return failBox(el, r);
    ctxGroups = r.groups;
    const gs = r.groups.filter(g => g.active);
    if (params && params.group) curG = params.group;
    if (params && params.tab) curTab = params.tab;
    if (!gs.some(g => g.id === curG)) curG = gs[0] && gs[0].id;
    const title = role() === 'admin' ? 'الحلقات' : 'حلقاتي';
    if (!gs.length) {
      el.innerHTML = `${Auth.bar()}<div class="vh"><h2>${title}</h2></div><div class="card empty"><h3>لا توجد حلقات بعد</h3><p>${role() === 'admin' ? 'أنشئي أول حلقة من صفحة الإدارة.' : 'لم تُسند إليكِ حلقة بعد. تواصلي مع المشرفة.'}</p>${role() === 'admin' ? '<a class="btn pri" href="#admin">صفحة الإدارة</a>' : ''}</div>`;
      return;
    }
    el.innerHTML = `${Auth.bar()}<div class="vh"><h2>${title}</h2></div>
      <div class="gpick">${field('الحلقة', `<select class="inp" id="gSel">${gs.map(g => `<option value="${esc(g.id)}" ${g.id === curG ? 'selected' : ''}>${esc(g.name)} (${ar(g.count)} طالبة)${role() === 'admin' ? ' · ' + esc(g.teacher) : ''}</option>`).join('')}</select>`)}</div>
      <div class="seg tabs2" role="tablist"><button data-t="st">الطالبات</button><button data-t="at">الحضور</button><button data-t="hw">الواجب</button><button data-t="rp">التقارير</button></div>
      <div id="gBody">${UI.skel()}</div>`;
    $('#gSel', el).onchange = e => { curG = e.target.value; try { sessionStorage.setItem('ab-staging-curG', curG); } catch (e2) {} data = null; load(); };
    $$('.tabs2 button', el).forEach(b => b.onclick = () => { curTab = b.dataset.t; load(!!data); });
    const body = $('#gBody', el);
    let data = null;
    async function load(keepData) {
      $$('.tabs2 button', el).forEach(b => b.classList.toggle('on', b.dataset.t === curTab));
      if (!keepData) {
        body.innerHTML = UI.skel();
        const x = await (groupP && curG === knownG ? groupP : Auth.call('group', { groupId: curG })); if (!alive(el)) return;
        if (!x.ok) { body.innerHTML = `<p class="alert">${esc(x.error)}</p><button class="btn" id="gRetry">إعادة المحاولة</button>`; $('#gRetry', body).onclick = () => load(); return; }
        data = x;
      }
      if (curTab === 'st') tabStudents(); else if (curTab === 'at') tabAttendance(); else if (curTab === 'rp') tabReports(); else tabHomework();
    }
    function tabStudents() {
      const act = data.students.filter(s => s.active).length;
      body.innerHTML = `<div class="card"><div class="row between"><h3>الطالبات (${ar(act)})</h3><button class="btn pri sm" id="addS">إضافة طالبة</button></div>
        ${studentsTable(data.students.slice().sort((a, b) => (b.active - a.active) || a.name.localeCompare(b.name, 'ar')))}</div>`;
      $('#addS', body).onclick = () => userForm(null, () => load(), { groupId: curG });
      $$('[data-stu]', body).forEach(b => b.onclick = () => openStudent(b.dataset.stu, () => load()));
    }
    function tabAttendance(date) {
      date = date || body.dataset.date || today(); body.dataset.date = date;
      const st = data.students.filter(s => s.active);
      const marks = {}; data.attendance.filter(a => a.date === date).forEach(a => marks[a.userId] = a.status);
      const recorded = Object.keys(marks).length > 0;
      const dates = [...new Set(data.attendance.map(a => a.date))].sort().reverse();
      body.innerHTML = `<div class="card"><div class="row between wrap"><h3>تسجيل الحضور</h3>${field('التاريخ', `<input class="inp sm" type="date" id="aDate" value="${date}" max="${today()}">`)}</div>
        ${recorded ? '<p class="chip">مسجّل لهذا اليوم، ويمكنكِ تعديله</p>' : ''}
        ${st.length ? `<div class="row"><button class="btn sm" id="allP">الكل حاضرات</button></div>
        <ul class="att-in">${st.map(s => `<li data-u="${esc(s.id)}"><b>${esc(s.name)}</b><span class="att-b">${STAT.map(x => `<button type="button" class="att-${STC[x]} ${marks[s.id] === x ? 'on' : ''}" data-s="${x}" aria-pressed="${marks[s.id] === x}">${x}</button>`).join('')}</span></li>`).join('')}</ul>
        <p class="alert" hidden></p><div class="row sticky-actions"><button class="btn pri" id="aSave">حفظ الحضور</button>${recorded && date === today() ? '<button type="button" class="btn danger" id="aUndo">تراجع عن حضور اليوم</button>' : ''}</div>` : '<div class="empty-note"><b>لا توجد طالبات في الحلقة بعد</b><span>أضيفي طالبة من تبويب «الطالبات» ثم سجّلي الحضور.</span></div>'}
        </div>
        <div class="card"><h3>ملخص الحضور</h3>${dates.length ? `<p class="mute sm">من ${ar(dates.length)} ${dates.length === 1 ? 'يوم' : 'أيام'} مسجّلة.</p>
          <div class="tbl-w"><table class="tbl"><thead><tr><th>الطالبة</th>${STAT.map(s => `<th>${s}</th>`).join('')}<th>نسبة الحضور</th></tr></thead><tbody>
          ${data.students.map(s => { const l = data.attendance.filter(a => a.userId === s.id), c = attCounts(l), n = l.length; return `<tr><td data-l="الطالبة"><b>${esc(s.name)}</b></td>${STAT.map(x => `<td data-l="${x}">${ar(c[x])}</td>`).join('')}<td data-l="نسبة الحضور">${n ? pct(Math.round((c['حاضرة'] + c['متأخرة']) / n * 100)) : '—'}</td></tr>`; }).join('')}
          </tbody></table></div>
          <p class="mute sm">أيام مسجّلة:</p><div class="row wrap">${dates.slice(0, 30).map(d => `<button class="chip" data-d="${d}">${dfmt(d)}</button>`).join('')}</div>` : '<p class="mute">لم يُسجَّل حضور بعد.</p>'}</div>`;
      $('#aDate', body).onchange = e => tabAttendance(e.target.value);
      $$('[data-d]', body).forEach(b => b.onclick = () => { tabAttendance(b.dataset.d); App.top(); });
      $$('.att-b button', body).forEach(b => b.onclick = () => { const was = b.classList.contains('on'); $$('button', b.parentNode).forEach(x => { const on = x === b && !was; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); });
      const all = $('#allP', body); if (all) all.onclick = () => $$('.att-b', body).forEach(g => $$('button', g).forEach(x => { const on = x.dataset.s === 'حاضرة'; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }));
      const sv = $('#aSave', body);
      const attValid = () => { if (sv) sv.disabled = !$('.att-in button.on', body); };
      $$('.att-b button', body).forEach(b => b.addEventListener('click', attValid));
      if (all) all.addEventListener('click', attValid);
      attValid();
      if (sv) sv.onclick = async () => {
        const m = {}; $$('.att-in li', body).forEach(li => { const on = $('button.on', li); if (on) m[li.dataset.u] = on.dataset.s; });
        if (!Object.keys(m).length) return err(body, 'اختاري حالة طالبة واحدة على الأقل.');
        sv.disabled = true;
        const x = await Auth.call('setAttendance', { groupId: curG, date: $('#aDate', body).value, marks: m });
        sv.disabled = false;
        if (!x.ok) return err(body, x.error);
        App.toast('تم حفظ الحضور'); load();
      };
      const undo = $('#aUndo', body);
      if (undo) undo.onclick = async () => {
        if (undo.dataset.sure !== '1') { undo.dataset.sure = '1'; undo.textContent = 'تأكيد التراجع؟ سيُمسح حضور اليوم'; return; }
        undo.disabled = true;
        const x = await Auth.call('setAttendance', { groupId: curG, date, marks: {} });
        if (!x.ok) { undo.disabled = false; return err(body, x.error); }
        App.toast('تم التراجع عن حضور اليوم'); load();
      };
    }
    function tabReports() {
      const [f0, t0] = lastMonth();
      body.innerHTML = `<div class="card"><h3>تقرير الحلقة</h3>${rangeBar('rngG', f0, t0)}<div id="gRep">${UI.skel()}</div></div>`;
      const go = async (f, t) => {
        const box = $('#gRep', body); box.innerHTML = UI.skel();
        const x = await Auth.call('groupReport', { groupId: curG, from: f, to: t }); if (!alive(el) || !$('#gRep', body)) return;
        if (!x.ok) { box.innerHTML = `<p class="alert">${esc(x.error)}</p><button class="btn" id="grRetry">إعادة المحاولة</button>`; $('#grRetry', box).onclick = () => go(f, t); return; }
        const S = x.students, tot = S.reduce((n, r) => n + r.newVerses, 0), ad = S.reduce((n, r) => n + r.attendance.days, 0), ap = S.reduce((n, r) => n + r.attendance.counts['حاضرة'] + r.attendance.counts['متأخرة'], 0);
        box.innerHTML = `<div class="kpis"><span><b>${ar(S.length)}</b>طالبة</span><span><b>${ar(tot)}</b>آية حفظ جديد (المجموع)</span><span><b>${ad ? pct(Math.round(ap / ad * 100)) : '—'}</b>نسبة حضور الحلقة</span><span><b>${ar(x.homework.length)}</b>واجب</span></div>
          ${S.length ? `<div class="tbl-w"><table class="tbl"><thead><tr><th>الطالبة</th><th>حفظ جديد</th><th>مراجعة</th><th>الاختبارات</th><th>الحضور</th><th>آخر درجة</th><th></th></tr></thead><tbody>
          ${S.map((r, i) => `<tr><td data-l="الطالبة"><b>${esc(r.user.name)}</b></td><td data-l="حفظ جديد">${ar(r.newVerses)} آية</td><td data-l="مراجعة">${ar(r.reviewVerses)} آية</td>
            <td data-l="الاختبارات">${r.quizzes.count ? ar(r.quizzes.ok) + '/' + ar(r.quizzes.total) : '—'}</td><td data-l="الحضور">${r.attendance.pct == null ? '—' : pct(r.attendance.pct)}</td>
            <td data-l="آخر درجة">${r.notes.find(n => n.grade) ? esc(r.notes.find(n => n.grade).grade) : '—'}</td>
            <td><span class="row wrap"><button class="btn sm pri" data-wa="${i}">واتساب</button><button class="btn sm" data-rs="${esc(r.user.id)}">التفاصيل</button></span></td></tr>`).join('')}
          </tbody></table></div>` : '<p class="mute">لا توجد طالبات.</p>'}
          <p class="mute sm">كل رسالة واتساب فيها تقرير الطالبة نفسها فقط، والمعلمة تختار محادثتها في واتساب.</p>`;
        $$('[data-rs]', box).forEach(b => b.onclick = () => { const st = data.students.find(s => s.id === b.dataset.rs); if (st) openReport(st, null, x.group.teacher); });
        $$('[data-wa]', box).forEach(b => b.onclick = () => waCompose(S[+b.dataset.wa], x.group.teacher, UI.closeModal));
      };
      wireRange($('#rngG', body), go); go(f0, t0);
    }
    function tabHomework() {
      body.innerHTML = `<div class="card"><h3>واجب جديد للحلقة</h3><form id="hForm" class="frm" novalidate>
        <textarea class="inp" id="hText" rows="2" placeholder="مثال: احفظي صفحة ١٢، وراجعي الربع الثاني"></textarea>
        <div class="row wrap">${field('موعد التسليم (اختياري)', `<input class="inp sm" type="date" id="hDue" min="${today()}">`)}</div>
        <p class="alert" hidden></p><div class="row"><button class="btn pri">إضافة الواجب</button></div></form></div>
        <div class="card"><h3>واجبات الحلقة</h3>${data.homework.length ? `<ul class="hw">${data.homework.map(h => `<li><p>${esc(h.text)}</p><small>${h.due ? 'التسليم: ' + dfmt(h.due) + ' · ' : ''}أُضيف ${rel(h.createdAt)} <button type="button" class="btn sm danger" data-delhw="${esc(h.id)}">حذف</button></small></li>`).join('')}</ul>` : '<div class="empty-note"><b>لا توجد واجبات بعد</b><span>أضيفي أول واجب من النموذج بالأعلى، وسيظهر للطالبات فورًا.</span></div>'}</div>`;
      guard($('#hForm', body), () => $('#hText', body).value.trim().length > 0);
      $('#hForm', body).onsubmit = async e => {
        e.preventDefault();
        const x = await Auth.call('addHomework', { groupId: curG, text: $('#hText', body).value, due: $('#hDue', body).value });
        if (!x.ok) return err($('#hForm', body), x.error);
        App.toast('تمت إضافة الواجب'); load();
      };
      $$('[data-delhw]', body).forEach(b => b.onclick = async () => {
        if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'تأكيد الحذف'; return; }
        const x = await Auth.call('deleteHomework', { id: b.dataset.delhw }); if (x.ok) load(); else App.toast(x.error);
      });
    }
    load();
  };

  /* ================= الإدارة (المشرفة) ================= */
  let admTab = 'ov';
  Views.admin = async (el, params) => {
    if (params && params.tab) admTab = params.tab;
    if (role() !== 'admin') { el.innerHTML = '<p class="alert">هذه الصفحة للمشرفات فقط.</p>'; return; }
    el.dataset.tk = Math.random(); busy(el);
    const [u, g] = await Promise.all([Auth.call('users'), Auth.call('groups')]); if (!alive(el)) return;
    if (!u.ok || !g.ok) return failBox(el, u.ok ? g : u);
    ctxGroups = g.groups;
    const users = u.users, groups = g.groups, byG = {}; groups.forEach(x => byG[x.id] = x);
    const students = users.filter(x => x.role === 'student'), staff = users.filter(x => x.role !== 'student');
    el.innerHTML = `${Auth.bar()}<div class="vh"><h2>الإدارة</h2></div>
      <div class="seg tabs2 scrollx" role="tablist"><button data-t="ov">نظرة عامة</button><button data-t="tc">المعلمات والمشرفات</button><button data-t="gr">الحلقات</button><button data-t="st">الطالبات</button><button data-t="lg">سجل التعديلات</button></div>
      <div id="aBody"></div>`;
    const body = $('#aBody', el);
    $$('.tabs2 button', el).forEach(b => b.onclick = () => { admTab = b.dataset.t; show(); });
    const reload = () => Views.admin(el);
    function show() {
      $$('.tabs2 button', el).forEach(b => b.classList.toggle('on', b.dataset.t === admTab));
      ({ ov, tc, gr, st, lg })[admTab]();
    }
    const wk = Date.now() - 7 * 864e5;
    function ov() {
      const act = students.filter(s => s.active);
      const recent = act.filter(s => [s.activeAt, s.lastLogin].some(t => t && new Date(t).getTime() > wk)).length;
      const saved = act.reduce((n, s) => n + (s.summary ? s.summary.saved : 0), 0);
      body.innerHTML = `<div class="tiles4">
          <div class="tile"><b>${ar(act.length)}</b><span>طالبة نشطة</span></div>
          <div class="tile"><b>${ar(staff.filter(s => s.role === 'teacher' && s.active).length)}</b><span>معلمة</span></div>
          <div class="tile"><b>${ar(groups.filter(x => x.active).length)}</b><span>حلقة</span></div>
          <div class="tile"><b>${ar(recent)}</b><span>دخلن آخر ٧ أيام</span></div>
          <div class="tile"><b>${ar(saved)}</b><span>آية محفوظة (مجموع الطالبات)</span></div></div>
        <div class="card"><h3>الحلقات</h3>${groups.length ? `<div class="tbl-w"><table class="tbl"><thead><tr><th>الحلقة</th><th>المعلمة</th><th>الطالبات</th><th>متوسط المحفوظ</th><th>نشطات آخر ٧ أيام</th></tr></thead><tbody>
          ${groups.filter(x => x.active).map(x => { const ss = act.filter(s => s.groupId === x.id), avg = ss.length ? Math.round(ss.reduce((n, s) => n + (s.summary ? s.summary.saved : 0), 0) / ss.length) : 0; const rc = ss.filter(s => [s.activeAt, s.lastLogin].some(t => t && new Date(t).getTime() > wk)).length;
            return `<tr><td data-l="الحلقة"><a href="#teach" data-open="${esc(x.id)}"><b>${esc(x.name)}</b></a></td><td data-l="المعلمة">${esc(x.teacher)}</td><td data-l="الطالبات">${ar(ss.length)}</td><td data-l="متوسط المحفوظ">${ss.length ? ar(avg) + ' آية' : '—'}</td><td data-l="نشطات آخر ٧ أيام">${ar(rc)}</td></tr>`; }).join('')}
          </tbody></table></div>` : '<p class="mute">لا توجد حلقات بعد. ابدئي بإضافة معلمة، ثم حلقة.</p>'}</div>
        <p class="mute sm">كل الأرقام محسوبة من السجلات الفعلية في الجدول.</p>`;
      $$('[data-open]', body).forEach(a => a.onclick = e => { e.preventDefault(); App.go('teach', { group: a.dataset.open }); });
    }
    function tc() {
      body.innerHTML = `<div class="card"><div class="row between"><h3>المعلمات والمشرفات</h3><button class="btn pri sm" id="addT">إضافة معلمة أو مشرفة</button></div>
        <div class="tbl-w"><table class="tbl"><thead><tr><th>الاسم</th><th>الدور</th><th>الدخول</th><th>الحلقات</th><th>آخر دخول</th><th></th></tr></thead><tbody>
        ${staff.map(s => `<tr class="${s.active ? '' : 'off'}"><td data-l="الاسم"><b>${esc(s.name)}</b>${s.active ? '' : ' <span class="st st-review">موقوف</span>'}</td><td data-l="الدور">${Auth.ROLE[s.role]}</td><td data-l="الدخول">${loginOf(s) || '—'}</td>
          <td data-l="الحلقات">${ar(groups.filter(x => x.teacherId === s.id && x.active).length)}</td><td data-l="آخر دخول">${s.lastLogin ? rel(s.lastLogin) : 'لم تدخل بعد'}</td>
          <td><span class="row wrap"><button class="btn sm" data-ed="${esc(s.id)}">تعديل</button><button class="btn sm" data-pw="${esc(s.id)}">كلمة مرور</button>${s.id === Auth.user.id ? '' : `<button class="btn sm ${s.active ? 'danger' : ''}" data-act="${esc(s.id)}">${s.active ? 'إيقاف' : 'تفعيل'}</button>`}</span></td></tr>`).join('')}
        </tbody></table></div></div>`;
      const find = id => staff.find(s => s.id === id);
      $('#addT', body).onclick = () => userForm(null, reload, { staff: true });
      $$('[data-ed]', body).forEach(b => b.onclick = () => userForm(find(b.dataset.ed), () => { UI.closeModal(); reload(); }));
      $$('[data-pw]', body).forEach(b => b.onclick = () => pwForm(find(b.dataset.pw), () => { UI.closeModal(); reload(); }));
      $$('[data-act]', body).forEach(b => b.onclick = async () => {
        const s = find(b.dataset.act);
        if (s.active && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'تأكيد الإيقاف'; return; }
        const x = await Auth.call('updateUser', { id: s.id, active: !s.active }); if (!x.ok) return App.toast(x.error); reload();
      });
    }
    function gr() {
      const tch = staff.filter(s => s.active);
      body.innerHTML = `<div class="card"><div class="row between"><h3>الحلقات</h3><button class="btn pri sm" id="addG">إضافة حلقة</button></div>
        ${groups.length ? `<div class="tbl-w"><table class="tbl"><thead><tr><th>الحلقة</th><th>المعلمة</th><th>الطالبات</th><th>الحالة</th><th></th></tr></thead><tbody>
        ${groups.map(x => `<tr class="${x.active ? '' : 'off'}"><td data-l="الحلقة"><b>${esc(x.name)}</b></td><td data-l="المعلمة">${esc(x.teacher)}</td><td data-l="الطالبات">${ar(x.count)}</td><td data-l="الحالة">${x.active ? 'نشطة' : 'موقوفة'}</td>
          <td><span class="row wrap">${x.active ? `<button class="btn sm" data-open="${esc(x.id)}">فتح الحلقة</button>` : ''}<button class="btn sm" data-eg="${esc(x.id)}">تعديل</button></span></td></tr>`).join('')}
        </tbody></table></div>` : '<p class="mute">لا توجد حلقات بعد.</p>'}</div>`;
      const form = x => {
        if (!tch.length) return App.toast('أضيفي معلمة أولًا');
        UI.modal(`<form id="gForm" class="frm" novalidate><h3>${x ? 'تعديل الحلقة' : 'حلقة جديدة'}</h3>
          ${field('اسم الحلقة', `<input class="inp" id="gName" value="${esc(x ? x.name : '')}" maxlength="80" placeholder="مثال: حلقة الفجر">`)}
          ${field('المعلمة', `<select class="inp" id="gT">${tch.map(t => `<option value="${esc(t.id)}" ${x && x.teacherId === t.id ? 'selected' : ''}>${esc(t.name)} (${Auth.ROLE[t.role]})</option>`).join('')}</select>`)}
          ${x ? field('الحالة', `<select class="inp" id="gA"><option value="1" ${x.active ? 'selected' : ''}>نشطة</option><option value="0" ${x.active ? '' : 'selected'}>موقوفة</option></select>`) : ''}
          <p class="alert" hidden></p><div class="row"><button class="btn pri">حفظ</button><button type="button" class="btn" id="gC">إلغاء</button></div></form>`);
        $('#gC').onclick = UI.closeModal;
        guard($('#gForm'), () => $('#gName').value.trim().length > 0);
        $('#gForm').onsubmit = async e => {
          e.preventDefault();
          const d = { name: $('#gName').value, teacherId: $('#gT').value };
          let r;
          if (x) { d.id = x.id; d.active = $('#gA').value === '1'; r = await Auth.call('updateGroup', d); } else r = await Auth.call('createGroup', d);
          if (!r.ok) return err($('#gForm'), r.error);
          UI.closeModal(); App.toast('تم الحفظ'); reload();
        };
      };
      $('#addG', body).onclick = () => form(null);
      $$('[data-eg]', body).forEach(b => b.onclick = () => form(groups.find(x => x.id === b.dataset.eg)));
      $$('[data-open]', body).forEach(b => b.onclick = () => App.go('teach', { group: b.dataset.open }));
    }
    function st() {
      body.innerHTML = `<div class="card"><div class="row between wrap"><h3>كل الطالبات (${ar(students.length)})</h3><button class="btn pri sm" id="addS">إضافة طالبة</button></div>
        <div class="row wrap filt"><input class="inp" id="q" placeholder="ابحثي بالاسم أو الرقم"><select class="inp" id="qg"><option value="">كل الحلقات</option>${groups.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></div>
        <div id="stT"></div></div>`;
      const draw = () => {
        const q = $('#q', body).value.trim().toLowerCase(), qg = $('#qg', body).value;
        const l = students.filter(s => (!qg || s.groupId === qg) && (!q || (s.name + ' ' + s.phone + ' ' + s.username).toLowerCase().includes(q)));
        $('#stT', body).innerHTML = studentsTable(l.sort((a, b) => (b.active - a.active) || a.name.localeCompare(b.name, 'ar')), byG);
        $$('[data-stu]', body).forEach(b => b.onclick = () => openStudent(b.dataset.stu, reload));
      };
      $('#q', body).oninput = draw; $('#qg', body).onchange = draw; draw();
      $('#addS', body).onclick = () => groups.some(x => x.active) ? userForm(null, reload, { groupId: $('#qg', body).value }) : App.toast('أنشئي حلقة أولًا');
    }
    async function lg() {
      body.innerHTML = UI.skel();
      const r = await Auth.call('audit', { limit: 500 }); if (!alive(el)) return;
      if (!r.ok) { body.innerHTML = `<p class="alert">${esc(r.error)}</p>`; return; }
      body.innerHTML = `<div class="card"><h3>سجل التعديلات</h3><p class="mute sm">سجل بكل إضافة أو تعديل أو حذف، ومن قام به ووقته. لا يمكن تعديل هذا السجل من المنصة.</p>
        <input class="inp" id="lq" placeholder="ابحثي في السجل">
        <div id="lT"></div></div>`;
      const draw = () => {
        const q = $('#lq', body).value.trim();
        const l = r.items.filter(i => !q || [i.actor, i.action, i.target, i.details].join(' ').includes(q));
        $('#lT', body).innerHTML = l.length ? `<div class="tbl-w"><table class="tbl"><thead><tr><th>الوقت</th><th>بواسطة</th><th>الإجراء</th><th>على</th><th>تفاصيل</th></tr></thead><tbody>
          ${l.map(i => `<tr><td data-l="الوقت">${tfmt(i.at)}</td><td data-l="بواسطة">${esc(i.actor)}</td><td data-l="الإجراء"><b>${esc(i.action)}</b></td><td data-l="على">${esc(i.target)}</td><td data-l="تفاصيل">${ar(esc(i.details))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mute">لا يوجد شيء في السجل بعد.</p>';
      };
      $('#lq', body).oninput = draw; draw();
    }
    show();
  };
}
