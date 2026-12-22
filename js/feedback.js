/* آراء الطالبات والإبلاغ عن الأخطاء.
   الرسائل تُرسل إلى نموذج Google (Google Form) وتتجمع ردوده في جدول Google Sheets.
   لربط النموذج: ضعي رابطه ومعرّفات حقوله هنا (من «الحصول على رابط معبأ مسبقًا»). */
window.FEEDBACK_FORM = window.FEEDBACK_FORM || {
  /* نموذج «آراء منصة رحلة أهل البقرة» (أنشأته ندى ٢٠/١٢) */
  url: 'https://docs.google.com/forms/d/e/1FAIpQLSdSLOnVGdrhae8HzXK0VoV3FqeH1OU-ibwJo0Vp5m2St9kmog/viewform',
  entries: { type: 'entry.1075491361', rating: 'entry.194812901', place: 'entry.230284597', msg: 'entry.381057507' } /* النوع، التقييم، المكان، الرسالة */
};

window.Feedback = (() => {
  const { $, $$, esc } = UI;
  const F = () => window.FEEDBACK_FORM;
  const ready = () => !!(F().url && F().entries.type && F().entries.msg);

  async function send(data, box) {
    const f = F(), e = f.entries, p = new URLSearchParams();
    if (e.type) p.append(e.type, data.type);
    if (e.rating && data.rating) p.append(e.rating, data.rating);
    if (e.place) p.append(e.place, data.place || '');
    if (e.msg) p.append(e.msg, data.msg);
    const done = () => { box.innerHTML = '<h3>وصلت رسالتك</h3><p>جزاكِ الله خيرًا، ملاحظتك تساعدنا نحسّن المنصة.</p><button class="btn pri" id="fbOk">تم</button>'; $('#fbOk').onclick = UI.closeModal; };
    try {
      await fetch(f.url.replace(/\/viewform.*$/, '/formResponse'), { method: 'POST', mode: 'no-cors', body: p });
      done();
    } catch (err) {
      /* إذا منعت بيئة العرض الإرسال المباشر: نفتح النموذج معبأً ويكفي الضغط على «إرسال» */
      window.open(f.url.replace(/\?.*$/, '') + '?usp=pp_url&' + p.toString(), '_blank', 'noopener');
      box.innerHTML = '<h3>خطوة أخيرة</h3><p>فتحنا لكِ النموذج في صفحة جديدة وفيه رسالتك جاهزة، اضغطي فيه على «إرسال».</p><button class="btn pri" id="fbOk">تم</button>';
      $('#fbOk').onclick = UI.closeModal;
    }
  }
  const notReady = box => {
    const n = $('.fb-note', box) || box.appendChild(Object.assign(document.createElement('p'), { className: 'fb-note alert' }));
    n.textContent = 'لم يُربط نموذج الردود بعد (نسخة مراجعة). بعد ربطه ستصل الرسائل إلى جدول الردود مباشرة.';
  };

  /* «رأيك يهمنا»: تقييم بالنجوم وسؤالان */
  function opinion() {
    let stars = 0;
    UI.modal(`<div class="fb" id="fbBox">
      <h3>رأيك يهمنا</h3>
      <p class="mute">قيّمي تجربتك مع المنصة:</p>
      <div class="stars" role="radiogroup" aria-label="التقييم">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-s="${n}" role="radio" aria-checked="false" aria-label="${n} من ٥">★</button>`).join('')}</div>
      <label class="fb-l">ما الذي أعجبكِ؟<textarea id="fbLike" rows="3"></textarea></label>
      <label class="fb-l">ما الذي يحتاج تحسينًا؟<textarea id="fbFix" rows="3"></textarea></label>
      <div class="row"><button class="btn pri" id="fbSend" disabled>إرسال</button><button class="btn" id="fbCancel">إلغاء</button></div>
    </div>`);
    const box = $('#fbBox');
    const fbValid = () => { $('#fbSend', box).disabled = !(stars || $('#fbLike', box).value.trim() || $('#fbFix', box).value.trim()); };
    ['#fbLike', '#fbFix'].forEach(q => $(q, box).addEventListener('input', fbValid));
    $$('[data-s]', box).forEach(b => b.onclick = () => { stars = +b.dataset.s; fbValid(); $$('[data-s]', box).forEach(x => { const on = +x.dataset.s <= stars; x.classList.toggle('on', on); x.setAttribute('aria-checked', +x.dataset.s === stars); }); });
    $('#fbCancel', box).onclick = UI.closeModal;
    $('#fbSend', box).onclick = () => {
      const like = $('#fbLike', box).value.trim(), fix = $('#fbFix', box).value.trim();
      if (!stars && !like && !fix) return notReadyMsg(box, 'اختاري تقييمًا أو اكتبي ملاحظة.');
      if (!ready()) return notReady(box);
      send({ type: 'رأي', rating: stars || '', place: 'المنصة', msg: `أعجبني: ${like || '-'}\nيحتاج تحسينًا: ${fix || '-'}` }, box);
    };
  }
  const notReadyMsg = (box, m) => { const n = $('.fb-note', box) || box.appendChild(Object.assign(document.createElement('p'), { className: 'fb-note alert' })); n.textContent = m; };

  /* «أبلغي عن خطأ»: المكان يُكتب تلقائيًا (القسم ورقم الآية أو السؤال) */
  const KINDS = ['في نص الآية', 'في التفسير', 'في التثبيت والتربيط', 'في السؤال أو الإجابة', 'أخرى'];
  function report(place, kind) {
    UI.modal(`<div class="fb" id="fbBox">
      <h3>أبلغي عن خطأ</h3>
      <p class="fb-place">المكان: <b>${esc(place)}</b></p>
      <p class="fb-l" style="margin-bottom:4px">نوع الخطأ:</p>
      <div class="row fb-kinds">${KINDS.map((k, i) => `<label class="chip"><input type="radio" name="fbk" value="${k}" ${k === kind || (!kind && i === KINDS.length - 1) ? 'checked' : ''}> ${k}</label>`).join('')}</div>
      <label class="fb-l">اكتبي الخطأ والتصحيح إن عرفتِه:<textarea id="fbMsg" rows="4"></textarea></label>
      <div class="row"><button class="btn pri" id="fbSend" disabled>إرسال</button><button class="btn" id="fbCancel">إلغاء</button></div>
    </div>`);
    const box = $('#fbBox');
    $('#fbMsg', box).addEventListener('input', e => { $('#fbSend', box).disabled = !e.target.value.trim(); });
    $('#fbCancel', box).onclick = UI.closeModal;
    $('#fbSend', box).onclick = () => {
      const msg = $('#fbMsg', box).value.trim();
      if (!msg) return notReadyMsg(box, 'اكتبي وصفًا قصيرًا للخطأ.');
      if (!ready()) return notReady(box);
      const k = ($('input[name=fbk]:checked', box) || {}).value || 'أخرى';
      send({ type: 'خطأ: ' + k, place, msg }, box);
    };
    setTimeout(() => $('#fbMsg', box) && $('#fbMsg', box).focus(), 50);
  }

  /* أي زر عليه data-fb أو data-err في أي مكان بالمنصة */
  document.addEventListener('click', e => {
    const fb = e.target.closest('[data-fb]'); if (fb) { e.preventDefault(); return opinion(); }
    const er = e.target.closest('[data-err]'); if (er) { e.preventDefault(); e.stopPropagation(); return report(er.dataset.err, er.dataset.kind); }
  });
  /* زر الإبلاغ الصغير الذي تضعه الصفحات بجانب الآيات والأسئلة */
  const btn = (place, kind) => `<button type="button" class="errbtn no-print" data-err="${esc(place)}"${kind ? ` data-kind="${esc(kind)}"` : ''} title="أبلغي عن خطأ هنا">${UI.icon('flag')}<span>أبلغي عن خطأ</span></button>`;
  return { opinion, report, btn };
})();
