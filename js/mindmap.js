/* الخريطة الذهنية التفاعلية للربع: مركز ← محاور ← أفكار فرعية، مع تحريك وتكبير ولمس */
{
  const { $, $$, esc, ar, rich, icon, KIND } = UI;
  window.Views = window.Views || {};
  /* ألوان المحاور من لوحة الهوية (درجات الأخضر والزيتوني والذهبي والوردي) */
  const HEX = ['', '#3E5A3B', '#4B6141', '#765A26', '#7A4545', '#2F452D', '#66572F'];
  const COL = HEX;
  const MODES = { full: 'الخريطة كاملة', main: 'الموضوعات الرئيسية', recall: 'وضع المراجعة', test: 'وضع الاختبار' };
  let mode = 'full', open = {}, revealed = {}, testHidden = {}, focus = -1, sel = null;
  let s = 1, tx = 0, ty = 0, keep = false;
  document.addEventListener('rub:change', () => { mode = 'full'; open = {}; revealed = {}; testHidden = {}; focus = -1; sel = null; });

  Views.map = (el, p) => {
    const M = App.rub.map;
    if (!M) { el.innerHTML = '<h2>الخريطة الذهنية للربع</h2>'; return Views.noContent(el, 'الخريطة الذهنية'); }
    if (p.mode) { mode = p.mode; revealed = {}; sel = null; focus = -1; }
    if (p.verse) { focus = M.branches.findIndex(b => p.verse >= b.v[0] && p.verse <= b.v[1]); mode = 'full'; sel = null; }
    el.innerHTML = `
      <h2>الخريطة الذهنية للربع</h2>
      <p class="mute mm-intro">اضغطي على أي محور لفتح فروعه، واسحبي للتحريك، وقرّبي بإصبعين أو بأزرار ＋ و－ للتكبير.</p>
      ${M.auto ? '<p class="note">«خريطة آيات» مؤقتة لهذا الربع، حتى تصل خريطة الأكاديمية الموضوعية.</p>' : ''}
      <div class="mm-tools">
        <div class="seg">${Object.entries(MODES).map(([k, t]) => `<button data-mode="${k}" class="${k === mode ? 'on' : ''}">${t}</button>`).join('')}</div>
        <span class="sp"></span>
        <button class="btn sm" id="zi" aria-label="تكبير">＋</button>
        <button class="btn sm" id="zo" aria-label="تصغير">－</button>
        <button class="btn sm" id="fit" aria-label="عرض الخريطة كلها" title="عرض الخريطة كلها">${UI.icon('fit')}<span class="lg">عرض الخريطة كلها</span></button>
        <button class="btn sm" id="ctr" aria-label="العودة للمركز" title="العودة للمركز">${UI.icon('target')}<span class="lg">العودة للمركز</span></button>
        <button class="btn sm" id="fs" aria-label="ملء الشاشة" title="ملء الشاشة">${UI.icon('full')}<span class="lg">ملء الشاشة</span></button>
      </div>
      <p class="note" id="modeNote" style="margin-top:10px"></p>
      <div class="mm" id="mm"><div class="mm-stage" id="stage"></div></div>
      <div class="mm-panel" id="panel"></div>`;

    const mm = $('#mm', el), stage = $('#stage', el), panel = $('#panel', el);
    const notes = {
      full: 'كل المحاور وفروعها ظاهرة. اضغطي على محور للتركيز عليه.',
      main: 'المحاور الرئيسية فقط بترتيب الربع. اضغطي على محور لفتح فروعه.',
      recall: 'الفروع مخفية: تذكّري أفكار كل محور، ثم اضغطي على الفرع لكشفه.',
      test: 'بعض الفروع مخفية عشوائيًا: استرجعيها ثم اضغطي للتحقق.'
    };
    $('#modeNote', el).textContent = notes[mode];

    if (mode === 'test' && !Object.keys(testHidden).length) M.branches.forEach((b, i) => b.kids.forEach((_, j) => { if (Math.random() < .5) testHidden[i + '-' + j] = 1; }));

    let W = 1440, cx = W / 2; const KH = 64, GAP = 28;
    const kidsShown = i => mode !== 'main' || open[i];
    const nb = M.branches.length, half = Math.ceil(nb / 2);
    const sides = [M.branches.map((_, i) => i).slice(0, half), M.branches.map((_, i) => i).slice(half)];
    const pos = [];
    let H = 0;
    const colH = sides.map(list => list.reduce((h, i) => h + Math.max(kidsShown(i) ? M.branches[i].kids.length : 1, 1.4) * KH + GAP, 0));
    H = Math.max(...colH, 520) + 60;
    sides.forEach((list, sd) => {
      let y = (H - colH[sd]) / 2 + 30;
      const dir = sd === 0 ? 1 : -1;
      list.forEach(i => {
        const b = M.branches[i], n = Math.max(kidsShown(i) ? b.kids.length : 1, 1.4), h = n * KH;
        const by = y + h / 2;
        pos[i] = { x: cx + dir * 290, y: by, dir, kids: b.kids.map((_, j) => ({ x: cx + dir * 560, y: y + KH / 2 + j * KH + (h - b.kids.length * KH) / 2 })) };
        y += h + GAP;
      });
    });
    let CY = H / 2;

    let html = `<svg width="${W}" height="${H}" id="links"></svg>
      <div class="node center" style="left:${cx}px;top:${CY}px" data-c="1">${esc(M.center)}<small>${esc(M.sub)}</small></div>`;
    M.branches.forEach((b, i) => {
      const P = pos[i], dim = focus >= 0 && focus !== i ? 'dim' : '';
      html += `<div class="node br ${dim}" data-b="${i}" style="left:${P.x}px;top:${P.y}px;background:${COL[b.c]};border-color:${COL[b.c]}">
        ${icon(b.ic, '#fff')}<span>${esc(b.t)}<small>الآيات ${b.v[1] !== b.v[0] ? UI.rng(b.v[0], b.v[1]) : ar(b.v[0])}</small></span></div>`;
      if (kidsShown(i)) b.kids.forEach((k, j) => {
        const key = i + '-' + j;
        const hid = (mode === 'recall' && !revealed[key]) || (mode === 'test' && testHidden[key] && !revealed[key]);
        html += `<div class="node kid ${hid ? 'qz' : ''} ${dim}" data-k="${key}" style="left:${P.kids[j].x}px;top:${P.kids[j].y}px;border-color:${COL[b.c]}">${hid ? '؟ ' : ''}${UI.qf(k.t)}<small>${k.v.length > 1 && k.v[0] !== k.v[k.v.length - 1] ? 'الآيات' : 'آية'} ${k.v.length > 1 && k.v[0] !== k.v[k.v.length - 1] ? UI.rng(k.v[0], k.v[k.v.length - 1]) : ar(k.v[0])}</small></div>`;
      });
    });
    stage.style.width = W + 'px'; stage.style.height = H + 'px';
    stage.innerHTML = html;
    const gen = stage._gen = (stage._gen || 0) + 1;

    const relay = () => {
    /* إعادة التوزيع بعد قياس الأحجام الفعلية حتى لا تتداخل المستطيلات */
    {
      const KG = 16, BG = 40, HG = 70;
      const cn = $('[data-c]', stage), cw = cn.offsetWidth;
      const ext = [0, 0], colHt = [0, 0], meas = [];
      sides.forEach((list, sd) => list.forEach(i => {
        const b = M.branches[i], bn = $(`[data-b="${i}"]`, stage);
        const ks = kidsShown(i) ? b.kids.map((_, j) => $(`[data-k="${i}-${j}"]`, stage)) : [];
        const kh = ks.map(n => n.offsetHeight), kw = ks.map(n => n.offsetWidth);
        const kidsH = kh.reduce((a, h) => a + h, 0) + Math.max(ks.length - 1, 0) * KG;
        const gh = Math.max(kidsH, bn.offsetHeight + 20);
        const bx = cw / 2 + HG + bn.offsetWidth / 2;
        const kx = bx + bn.offsetWidth / 2 + HG;
        meas[i] = { bn, ks, kh, kw, kidsH, gh, bx, kx };
        ext[sd] = Math.max(ext[sd], kw.length ? kx + Math.max(...kw) : bx + bn.offsetWidth / 2);
        colHt[sd] += gh + BG;
      }));
      W = Math.max(1440, 2 * Math.max(...ext) + 80); cx = W / 2;
      H = Math.max(...colHt, 520) + 60; CY = H / 2;
      sides.forEach((list, sd) => {
        const dir = sd === 0 ? 1 : -1;
        let y = (H - colHt[sd]) / 2 + BG / 2;
        list.forEach(i => {
          const m = meas[i], by = y + m.gh / 2;
          pos[i].x = cx + dir * m.bx; pos[i].y = by; pos[i].dir = dir;
          m.bn.style.left = pos[i].x + 'px'; m.bn.style.top = by + 'px';
          let ky = by - m.kidsH / 2;
          m.ks.forEach((n, j) => {
            const kx = cx + dir * (m.kx + m.kw[j] / 2), yy = ky + m.kh[j] / 2;
            pos[i].kids[j] = { x: kx, y: yy };
            n.style.left = kx + 'px'; n.style.top = yy + 'px';
            ky += m.kh[j] + KG;
          });
          y += m.gh + BG;
        });
      });
      cn.style.left = cx + 'px'; cn.style.top = CY + 'px';
      stage.style.width = W + 'px'; stage.style.height = H + 'px';
      const sv = $('#links', stage); sv.setAttribute('width', W); sv.setAttribute('height', H);
    }

    /* رسم الروابط المنحنية بعد قياس العُقد */
    const svg = $('#links', stage);
    const box = n => ({ x: n.offsetLeft, y: n.offsetTop, w: n.offsetWidth, h: n.offsetHeight });
    let paths = '';
    const center = box($('[data-c]', stage));
    M.branches.forEach((b, i) => {
      const P = pos[i], bn = box($(`[data-b="${i}"]`, stage));
      const x1 = cx + P.dir * center.w / 2 * .9, x2 = P.x - P.dir * bn.w / 2;
      const op = focus >= 0 && focus !== i ? .2 : 1;
      paths += `<path d="M${x1},${CY} C${(x1 + x2) / 2},${CY} ${(x1 + x2) / 2},${P.y} ${x2},${P.y}" stroke="${HEX[b.c]}" stroke-width="7" fill="none" stroke-linecap="round" opacity="${op}"/>`;
      if (kidsShown(i)) b.kids.forEach((_, j) => {
        const kn = box($(`[data-k="${i}-${j}"]`, stage));
        const a = P.x + P.dir * bn.w / 2, c = P.kids[j].x - P.dir * kn.w / 2, ky = P.kids[j].y;
        paths += `<path d="M${a},${P.y} C${(a + c) / 2},${P.y} ${(a + c) / 2},${ky} ${c},${ky}" stroke="${HEX[b.c]}" stroke-width="3" fill="none" opacity="${op * .8}"/>`;
      });
    });
    svg.innerHTML = paths;
    };
    relay();
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (stage.isConnected && stage._gen === gen) relay(); });

    /* التحريك والتكبير */
    const apply = () => { stage.style.transform = `translate(${tx}px,${ty}px) scale(${s})`; };
    const zoomAt = (f, px, py) => { const ns = Math.min(2.5, Math.max(.25, s * f)); tx = px - (px - tx) * ns / s; ty = py - (py - ty) * ns / s; s = ns; apply(); };
    const fit = (all) => { const r = mm.getBoundingClientRect(); s = Math.min(r.width / W, r.height / H) * .96; if (!all) s = Math.max(s, Math.min(.75, r.width / W)); tx = (r.width - W * s) / 2; ty = r.height / 2 - CY * s; apply(); };
    const toCenter = (x = cx, y = CY, sc) => { const r = mm.getBoundingClientRect(); s = sc || (r.width < 700 ? .8 : 1); const vh = Math.min(r.height, innerHeight - Math.max(r.top, 0) - (innerWidth <= 900 ? 84 : 0)); tx = r.width / 2 - x * s; ty = Math.max(vh, 240) / 2 - y * s; apply(); };
    if (keep) apply(); else if (focus >= 0) toCenter(pos[focus].x - pos[focus].dir * 120, pos[focus].y); else if (mm.clientWidth >= 900) fit(); else toCenter(cx, CY, .78);

    $('#zi', el).onclick = () => zoomAt(1.2, mm.clientWidth / 2, mm.clientHeight / 2);
    $('#zo', el).onclick = () => zoomAt(1 / 1.2, mm.clientWidth / 2, mm.clientHeight / 2);
    $('#fit', el).onclick = () => fit(true);
    $('#ctr', el).onclick = () => { focus = -1; sel = null; Views.map(el, {}); };
    $('#fs', el).onclick = () => { (mm.requestFullscreen ? mm.requestFullscreen() : Promise.reject()).then(() => setTimeout(fit, 150)).catch(() => {}); };
    $$('[data-mode]', el).forEach(b => b.onclick = () => { mode = b.dataset.mode; revealed = {}; testHidden = {}; focus = -1; sel = null; open = {}; Views.map(el, {}); });

    const pts = new Map(); let moved = 0, pinch = 0;
    mm.onpointerdown = e => { mm.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; };
    mm.onpointermove = e => {
      if (!pts.has(e.pointerId)) return;
      const [ox, oy] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = mm.getBoundingClientRect();
        if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top);
        pinch = d; moved = 10; return;
      }
      tx += e.clientX - ox; ty += e.clientY - oy; moved += Math.abs(e.clientX - ox) + Math.abs(e.clientY - oy); apply();
    };
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; };
    mm.onpointerup = e => { up(e); if (moved < 6) tap(document.elementFromPoint(e.clientX, e.clientY)); };
    mm.onpointercancel = up;
    mm.onwheel = e => { e.preventDefault(); const r = mm.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - r.left, e.clientY - r.top); };

    function tap(t) {
      const n = t && t.closest('.node'); if (!n) return;
      if (n.dataset.c) { focus = -1; sel = null; Views.map(el, {}); return; }
      if (n.dataset.b) { const i = +n.dataset.b; focus = focus === i ? -1 : i; open[i] = true; sel = focus < 0 ? null : ['b', i]; Views.map(el, {}); return; }
      if (n.dataset.k) {
        const [i, j] = n.dataset.k.split('-').map(Number);
        if (n.classList.contains('qz')) { revealed[n.dataset.k] = 1; sel = ['k', i, j]; keep = true; Views.map(el, {}); keep = false; return; }
        sel = ['k', i, j]; showKid(i, j); panel.scrollIntoView({ block: 'nearest' });
      }
    }
    function verseChips(a, b) { let h = ''; for (let n = a; n <= b; n++) h += `<button class="chip" data-gv="${n}">آية ${ar(n)}</button>`; return h; }
    function bind() {
      $$('[data-gv]', panel).forEach(b => b.onclick = () => App.go('hifz', { verse: +b.dataset.gv }));
      $$('[data-gu]', panel).forEach(b => b.onclick = () => App.go('tathbeet', { unit: b.dataset.gu }));
    }
    function showCenter() {
      panel.innerHTML = `<div class="card"><h3>${esc(M.center)} · ${esc(M.sub)}</h3><p>تسلسل موضوعات الربع: ${M.branches.map(b => `<b style="color:${COL[b.c]}">${esc(b.t)}</b>`).join(' ← ')}</p></div>`;
    }
    function showBranch(i) {
      const b = M.branches[i];
      const prev = M.branches[i - 1], next = M.branches[i + 1];
      panel.innerHTML = `<div class="card" style="border-top:5px solid ${COL[b.c]}">
        <h3>${esc(b.t)} · الآيات ${b.v[1] !== b.v[0] ? UI.rng(b.v[0], b.v[1]) : ar(b.v[0])}</h3>
        <div class="legend-v">${verseChips(b.v[0], b.v[1])}</div>
        <ul>${b.kids.map(k => `<li>${UI.qf(k.t)} <span class="mute">(آية <bdi class="bnum">${k.v.map(ar).join('–')}</bdi>)</span></li>`).join('')}</ul>
        <div class="row">${prev ? `<button class="btn sm" data-nb="${i - 1}">→ ${esc(prev.t)}</button>` : ''}${next ? `<button class="btn sm" data-nb="${i + 1}">${esc(next.t)} ←</button>` : ''}</div></div>`;
      bind();
      $$('[data-nb]', panel).forEach(x => x.onclick = () => { focus = +x.dataset.nb; open[focus] = true; sel = ['b', focus]; Views.map(el, {}); });
    }
    function showKid(i, j) {
      const b = M.branches[i], k = b.kids[j], u = App.unit(k.u);
      panel.innerHTML = `<div class="card" style="border-top:5px solid ${COL[b.c]}">
        <p class="mute" style="margin:0">${esc(b.t)}</p><h3>${UI.qf(k.t)}</h3>
        <div class="legend-v">${verseChips(k.v[0], k.v[k.v.length - 1])}</div>
        ${u ? `<div class="tips">${u.items.map(x => `<div class="it"><span class="k k-${x.k}">${KIND[x.k]}</span><div>${rich(x.x)}</div></div>`).join('')}</div>
        <div class="row" style="margin-top:10px"><button class="btn sm soft" data-gu="${u.id}">افتحي في قسم التثبيت</button></div>` : ''}</div>`;
      bind();
    }
    if (p.verse && focus >= 0) sel = ['b', focus];
    if (sel && sel[0] === 'b') showBranch(sel[1]); else if (sel && sel[0] === 'k') showKid(sel[1], sel[2]); else showCenter();
  };
}
