/* الاختبارات والتدريبات: إكمال الآية، بداية الآية التالية، ترتيب الآيات، الربط، اختبار الربع، مراجعة الأخطاء */
{
  const { $, $$, esc, ar, pct, rich, shuffle } = UI;
  window.Views = window.Views || {};
  let scope = 0;
  document.addEventListener('rub:change', () => { scope = 0; });
  const T = {
    complete: 'إكمال الآية', next: 'بداية الآية التالية', order: 'ترتيب الآيات', link: 'الربط والتثبيت'
  };
  const inScope = sc => { const pg = App.rub.pages.find(p => p.n === sc); return pg ? App.verses.filter(v => v.n >= pg.from && v.n <= pg.to) : App.verses; };
  const head = (n, k) => App.verse(n).w.slice(0, k).join(' ');
  const pick = (arr, k) => shuffle(arr).slice(0, k);
  function opts(right, pool) {
    const seen = new Set([right]), out = [right];
    for (const x of shuffle(pool)) { if (out.length === 4) break; if (!seen.has(x)) { seen.add(x); out.push(x); } }
    return shuffle(out);
  }

  /* مولدات الأسئلة — كلها من نص المصحف المعتمد أو من مادة التثبيت */
  const G = {
    complete(n) {
      const w = App.verse(n).w; if (w.length < 4) return null;
      const cut = Math.ceil(w.length / 2), right = w.slice(cut).join(' ');
      const pool = App.verses.filter(v => v.n !== n && v.w.length >= 4).map(v => v.w.slice(Math.ceil(v.w.length / 2)).join(' '));
      return { kind: 'complete', key: n, v: [n], c: [n], qr: true, title: T.complete, prompt: `أكملي الآية ${ar(n)}:`, quote: w.slice(0, cut).join(' ') + ' …', a: right, o: opts(right, pool) };
    },
    next(n) {
      if (n >= App.all.length) return null;
      const w = App.verse(n).w, right = head(n + 1, 3);
      const pool = App.verses.filter(v => v.n !== n + 1 && v.n !== 1).map(v => head(v.n, 3));
      return { kind: 'next', key: n, v: [n, n + 1], c: [n], qr: true, title: T.next, prompt: `هذه نهاية الآية ${ar(n)}، فبمَ تبدأ الآية التالية؟`, quote: '… ' + w.slice(-4).join(' '), a: right, o: opts(right, pool) };
    },
    link(key) {
      /* المفتاح «رقم الربع-رقم السؤال»؛ الأرقام المجردة من الإصدار الأول تعني الربع الأول */
      const [rid, i] = typeof key === 'number' ? [1, key] : String(key).includes('-') ? String(key).split('-').map(Number) : [App.rub.id, +key];
      const c = App.content(rid), q = c && c.linkQs[i]; if (!q) return null;
      return { kind: 'link', key: rid + '-' + i, v: q.v, c: q.v.slice(0, 1), u: q.u, title: T.link, prompt: q.q, a: q.a, o: shuffle([q.a, ...q.o]) };
    },
    order(sc) {
      const vs = inScope(sc); if (vs.length < 3) return null;
      const k = Math.min(5, vs.length), st = Math.floor(Math.random() * (vs.length - k + 1));
      const seq = vs.slice(st, st + k).map(v => v.n);
      return { kind: 'order', key: seq.join(','), v: seq, c: [], title: T.order, prompt: 'رتّبي بدايات الآيات حسب ترتيبها في المصحف (اضغطي عليها بالترتيب):', seq, a: seq.map(n => ar(n) + ': ' + head(n, 3)).join(' ← ') };
    }
  };

  function build(type, p) {
    const vs = inScope(scope).map(v => v.n);
    const linkIdx = App.rub.linkQs.map((q, i) => i).filter(i => !scope || App.rub.linkQs[i].v.some(n => vs.includes(n)));
    let qs = [];
    if (type === 'complete') qs = pick(vs, 8).map(G.complete);
    if (type === 'next') qs = pick(vs.filter(n => n < App.rub.to), 8).map(G.next);
    if (type === 'link') qs = pick(linkIdx, 8).map(i => G.link(App.rub.id + '-' + i));
    if (type === 'order') qs = [G.order(scope), G.order(scope), G.order(scope)];
    if (type === 'verse') { const n = p.verse; qs = [G.complete(n), G.next(n), n > 1 ? G.next(n - 1) : null, ...App.rub.linkQs.map((q, i) => q.v.includes(n) ? G.link(App.rub.id + '-' + i) : null)]; }
    if (type === 'rub') {
      scope = 0; const all = App.verses.map(v => v.n), L = Math.min(3, App.rub.linkQs.length);
      qs = [...pick(all, 6 - Math.ceil(L * 2 / 3)).map(G.complete), ...pick(all.filter(n => n < App.rub.to), L === 3 ? 4 : 5).map(G.next), ...pick(App.rub.linkQs.map((_, i) => i), L).map(i => G.link(App.rub.id + '-' + i)), G.order(0)];
      qs = shuffle(qs.filter(Boolean));
    }
    if (type === 'mistakes') qs = Store.get().mistakes.map(m => m.kind === 'order' ? G.order(0) : G[m.kind](m.key));
    return qs.filter(Boolean);
  }
  const NAMES = { complete: T.complete, next: T.next, link: T.link, order: T.order, verse: 'اختبار آية', rub: 'اختبار الربع الشامل', mistakes: 'مراجعة الأخطاء' };

  Views.quiz = (el, p) => {
    if (p.scope !== undefined) scope = p.scope;
    if (p.start) return run(el, p.start, p);
    const mc = Store.get().mistakes.length;
    el.innerHTML = `
      <h2>الاختبارات والتدريبات</h2>
      <div class="card row">
        <label>النطاق <select class="inp" id="sc"><option value="0">الربع ${App.rub.ord} كله</option>${App.rub.pages.map(x => `<option value="${x.n}">صفحة ${ar(x.n)}</option>`).join('')}</select></label>
        <span class="mute" style="font-size:17px">أسئلة الآيات من نص المصحف المعتمد (رواية حفص)، وأسئلة الربط من مادة التثبيت.</span>
      </div>
      <div class="qgrid">
        <button class="qtile" data-t="complete"><b>إكمال الآية</b><span>يظهر جزء من الآية واختاري تكملتها.</span></button>
        <button class="qtile" data-t="next"><b>بداية الآية التالية</b><span>نهاية آية، فبمَ تبدأ التي بعدها؟</span></button>
        <button class="qtile" data-t="order"><b>ترتيب الآيات</b><span>رتّبي بدايات الآيات كما في المصحف.</span></button>
        <button class="qtile" data-t="link" ${App.rub.linkQs.length ? '' : 'disabled'}><b>الربط والتثبيت</b><span>${App.rub.linkQs.length ? 'الكلمات المفتاحية والمتشابهات والقواعد.' : 'تحتاج مادة التثبيت لهذا الربع، ولم تُرفع بعد.'}</span></button>
        <button class="qtile gold" data-t="rub"><b>اختبار الربع الشامل</b><span>١٢ سؤالًا متنوعًا لتقييم حفظك للربع.</span></button>
        <button class="qtile" data-t="mistakes" ${mc ? '' : 'disabled'}><b>مراجعة الأخطاء</b><span>${mc ? `${ar(mc)} سؤالًا أخطأتِ فيه` : 'لا توجد أخطاء بعد'}</span></button>
      </div>`;
    $('#sc', el).value = scope;
    $('#sc', el).onchange = e => scope = +e.target.value;
    $$('[data-t]', el).forEach(b => b.onclick = () => run(el, b.dataset.t, {}));
  };

  function run(el, type, p) {
    const qs = build(type, p);
    let i = 0, ok = 0;
    const wrong = new Set();
    const name = NAMES[type] + (type === 'verse' ? ' ' + ar(p.verse) : '') + (scope && !['rub', 'verse', 'mistakes'].includes(type) ? ' · صفحة ' + ar(scope) : ['verse', 'mistakes'].includes(type) ? '' : ' · الربع ' + App.rub.ord);
    if (!qs.length) { el.innerHTML = `<div class="card"><p>لا توجد أسئلة متاحة لهذا الاختيار.</p><button class="btn" id="back">العودة</button></div>`; $('#back', el).onclick = () => Views.quiz(el, {}); return; }
    show();

    function show() {
      App.top();
      const q = qs[i];
      el.innerHTML = `
        <div class="row" style="margin-top:18px"><h2 style="margin:0">${esc(name)}</h2><span class="sp"></span>${UI.fsCtl()}<span class="chip">سؤال ${ar(i + 1)} من ${ar(qs.length)}</span><span class="chip">صحيح ${ar(ok)}</span></div>
        <div class="bar" style="margin:10px 0"><i style="width:${i / qs.length * 100}%"></i></div>
        <div class="card qbox">
          <div class="qhead"><span class="qlabel">السؤال ${ar(i + 1)}</span><span class="chip">${esc(q.title)}</span><span class="sp"></span>${Feedback.btn(name + ' · السؤال ' + ar(i + 1) + ' (' + q.title + ')' + (q.v && q.v.length && type !== 'verse' ? ' · آية ' + ar(q.v[0]) : ''), 'في السؤال أو الإجابة')}</div>
          <div class="qprompt">${rich(q.prompt)}${q.quote ? `<span class="quran">${esc(q.quote)}</span>` : ''}</div>
          <p class="alabel">${q.kind === 'order' ? 'الإجابة: اضغطي على الآيات بترتيبها في المصحف' : 'الإجابة: اختاري الاختيار الصحيح'}</p>
          <div id="ans"></div>
          <div id="fb"></div>
        </div>
        <div class="row"><button class="btn" id="quit">إنهاء والعودة</button></div>`;
      $('#quit', el).onclick = () => { Views.quiz(el, {}); App.top(); };
      q.kind === 'order' ? orderUI(q) : mcq(q);
    }
    function mcq(q) {
      const box = $('#ans', el);
      box.innerHTML = `<div class="opts">${q.o.map((o, k) => `<button class="opt ${q.qr ? 'qr' : ''}" data-k="${k}"><span class="lt">${'أبجدهوزح'[k]}</span><span class="tx">${esc(o)}</span></button>`).join('')}</div>`;
      $$('.opt', box).forEach(b => b.onclick = () => {
        const good = q.o[+b.dataset.k] === q.a;
        $$('.opt', box).forEach(x => { x.disabled = true; if (q.o[+x.dataset.k] === q.a) x.classList.add('right'); });
        if (!good) b.classList.add('wrong');
        done(q, good);
      });
    }
    function orderUI(q) {
      const box = $('#ans', el), mix = shuffle(q.seq); let picked = [];
      const draw = () => {
        box.innerHTML = `<div class="picked">${picked.map((n, k) => `<div class="opt qr" style="border-color:var(--gold)"><span class="n" style="display:inline-grid;width:34px;height:34px;border-radius:50%;background:var(--gold-s);place-items:center;font:700 18px var(--ui);margin-inline-end:8px">${ar(k + 1)}</span>${esc(head(n, 4))}…</div>`).join('')}</div>
          <div class="order">${mix.filter(n => !picked.includes(n)).map(n => `<button class="opt qr" data-n="${n}">${esc(head(n, 4))}…</button>`).join('')}</div>
          ${picked.length ? '<button class="btn sm" id="undo" style="margin-top:8px">تراجعي خطوة</button>' : ''}`;
        $$('[data-n]', box).forEach(b => b.onclick = () => { picked.push(+b.dataset.n); if (picked.length === q.seq.length) finish(); else draw(); });
        const u = $('#undo', box); if (u) u.onclick = () => { picked.pop(); draw(); };
      };
      const finish = () => {
        const good = picked.every((n, k) => n === q.seq[k]);
        box.innerHTML = `<div class="picked">${picked.map((n, k) => `<div class="opt qr ${n === q.seq[k] ? 'right' : 'wrong'}">${esc(head(n, 4))}… <span class="chip">آية ${ar(n)}</span></div>`).join('')}</div>`;
        done(q, good);
      };
      draw();
    }
    function done(q, good) {
      /* الاحتساب على الآية المختبرة فعليًا فقط: اختبار آية واحدة لا يغيّر حالة غيرها،
         وترتيب الآيات تدريب لا يثبت الحفظ فلا يُحتسب */
      const credit = type === 'verse' ? [p.verse] : (q.c || q.v);
      if (good) ok++; else credit.forEach(n => wrong.add(n));
      Store.result(credit, good, { id: q.kind + ':' + q.key, kind: q.kind, key: q.key, type: q.title, q: (q.prompt + ' ' + (q.quote || '')).trim(), a: q.a, v: credit });
      App.refresh();
      const u = q.u ? App.unit(q.u) : App.unitsFor(q.v[q.v.length - 1])[0];
      $('#fb', el).innerHTML = `<div class="fb ${good ? 'ok' : 'no'}"><b>${good ? 'إجابة صحيحة، أحسنتِ!' : 'ليست صحيحة.'}</b>${good ? '' : ` الصواب: <span class="${q.qr ? 'qq' : ''}">${esc(q.a)}</span>`}</div>
        <div class="row" style="margin-top:10px">
          <button class="btn pri" id="nx">${i + 1 < qs.length ? 'السؤال التالي' : 'عرض النتيجة'}</button>
          ${u ? `<button class="btn soft" id="tu">وسيلة التثبيت</button>` : ''}
          <button class="btn soft" id="pg">صفحة المصحف</button>
        </div>`;
      $('#nx', el).onclick = () => { i++; i < qs.length ? show() : end(); };
      if (u) $('#tu', el).onclick = () => UI.modal(`<h3>${rich(u.title)}</h3><div class="tips">${u.items.map(x => `<div class="it"><span class="k k-${x.k}">${UI.KIND[x.k]}</span><div>${rich(x.x)}</div></div>`).join('')}</div>`);
      $('#pg', el).onclick = () => { const pg = App.pageOf(q.v[0]); UI.modal(`<h3>صفحة ${ar(pg.n)}</h3><img src="${pg.img}" alt="صفحة ${pg.n} من المصحف" style="width:100%;border-radius:10px">`); };
      $('#nx', el).focus();
    }
    function end() {
      Store.quiz({ name, ok, total: qs.length });
      const pc = Math.round(ok / qs.length * 100), W = [...wrong].sort((a, b) => a - b);
      const R = App.rub, nextRub = R.id < 20 ? R.id + 1 : 0;
      /* الخطوة التالية حسب النتيجة الفعلية */
      let nextHtml;
      if (W.length) nextHtml = `<h3>الخطوة التالية: راجعي ${W.length === 1 ? 'الآية' : 'الآيات'} التي أخطأتِ فيها</h3>
          <div class="row" style="justify-content:center">${W.map(n => `<button class="chip" data-wv="${n}">آية ${ar(n)}</button>`).join('')}</div>
          <div class="row" style="justify-content:center;margin-top:10px">
            <button class="btn pri" id="fix">ابدئي بمراجعة آية ${ar(W[0])}</button>
            <button class="btn soft" id="ikh">إخفاء كلمات آية ${ar(W[0])}</button>
          </div>`;
      else if (type === 'rub' && nextRub) nextHtml = `<h3>الخطوة التالية</h3><p>أتممتِ اختبار الربع بلا أخطاء. انتقلي للربع ${App.ORD[nextRub - 1]}، وارجعي لاختبار هذا الربع في يوم آخر ليصبح «متقنًا».</p>
          <div class="row" style="justify-content:center"><button class="btn pri" id="nr">ابدئي الربع ${App.ORD[nextRub - 1]}</button></div>`;
      else if (type !== 'rub') nextHtml = `<h3>الخطوة التالية</h3><p>لا أخطاء في هذا الاختبار. جرّبي اختبار الربع الشامل لتقييم حفظك للربع كله.</p>
          <div class="row" style="justify-content:center"><button class="btn pri" id="toRub">اختبار الربع الشامل</button></div>`;
      else nextHtml = '<h3>أتممتِ آخر ربع في السورة بلا أخطاء، بارك الله فيكِ.</h3>';
      el.innerHTML = `<div class="card qbox" style="text-align:center;margin-top:24px">
        <p class="score">${pct(pc)}</p>
        <p style="font-size:22px">${ar(ok)} إجابة صحيحة من ${ar(qs.length)}</p>
        <p>${pc >= 80 ? 'ممتاز! استمري على المراجعة حتى يثبت الحفظ.' : 'راجعي الآيات التي أخطأتِ فيها، ثم أعيدي الاختبار.'}</p>
        <div class="qnext">${nextHtml}</div>
        <div class="row" style="justify-content:center">
          <button class="btn" id="again">أعيدي الاختبار</button>
          <button class="btn" id="menu">كل الاختبارات</button>
          <button class="btn soft" id="rev">المراجعة والتقدم</button>
        </div></div>`;
      window.scrollTo({ top: 0 });
      $$('[data-wv]', el).forEach(b => b.onclick = () => App.go('hifz', { verse: +b.dataset.wv }));
      if ($('#fix', el)) $('#fix', el).onclick = () => App.go('hifz', { verse: W[0] });
      if ($('#ikh', el)) $('#ikh', el).onclick = () => App.go('ikhfa', { verse: W[0] });
      if ($('#nr', el)) $('#nr', el).onclick = () => App.setRub(nextRub, 'home');
      if ($('#toRub', el)) $('#toRub', el).onclick = () => run(el, 'rub', {});
      $('#again', el).onclick = () => run(el, type, p);
      $('#menu', el).onclick = () => { Views.quiz(el, {}); App.top(); };
      $('#rev', el).onclick = () => App.go('review');
    }
  }
}
