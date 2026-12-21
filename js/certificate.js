/* الشهادة: تُرسم صورة (PNG) بتصميم المنصة، وتُشارك على واتساب.
   على الموبايل: زر المشاركة يرسل الصورة مباشرة. على الكمبيوتر: تُحمَّل الصورة ويُفتح واتساب على رقم الطالبة. */
window.Cert = (() => {
  const W = 1600, H = 1131;
  const C = { bg: '#F9F5EC', card: '#FFFDF8', deep: '#33502F', nav: '#253A23', gold: '#D7B87A', goldT: '#74571C', ink: '#141B13', mute: '#383E35', mint: '#C8D6C1', rose: '#D9B2B2' };
  const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const dateAr = iso => { const [y, m, d] = iso.split('-').map(Number); return ar(d) + '/' + ar(m) + '/' + ar(y); };
  const hijri = iso => { try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso + 'T12:00:00')); } catch (e) { return ''; } };
  const img = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

  function wrap(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/).filter(Boolean), lines = []; let line = '';
    words.forEach(w => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line);
    return lines;
  }
  function leaf(ctx, x, y, s, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = C.mint;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * .5, -s * .45, s, 0); ctx.quadraticCurveTo(s * .5, s * .45, 0, 0); ctx.fill();
    ctx.strokeStyle = '#7A8F6A'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * .9, 0); ctx.stroke(); ctx.restore();
  }
  function corner(ctx, x, y, sx, sy) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy);
    ctx.strokeStyle = C.gold; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 90); ctx.lineTo(0, 0); ctx.lineTo(90, 0); ctx.stroke();
    leaf(ctx, 18, 18, 60, Math.PI / 4); leaf(ctx, 18, 18, 44, Math.PI / 4 - .6); leaf(ctx, 18, 18, 44, Math.PI / 4 + .6);
    ctx.restore();
  }

  /* c = { no, date, title, reason, by, student } */
  async function draw(c) {
    try { await Promise.all(['700 64px Cairo', '700 40px Cairo', '500 30px Tajawal', '700 30px Tajawal'].map(f => document.fonts.load(f, 'أبجد'))); } catch (e) {}
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'); x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.fillStyle = C.bg; x.fillRect(0, 0, W, H);
    /* إطار مزدوج: أخضر ثم ذهبي */
    x.fillStyle = C.nav; x.fillRect(28, 28, W - 56, H - 56);
    x.fillStyle = C.card; x.fillRect(46, 46, W - 92, H - 92);
    x.strokeStyle = C.gold; x.lineWidth = 3; x.strokeRect(64, 64, W - 128, H - 128);
    corner(x, 84, 84, 1, 1); corner(x, W - 84, 84, -1, 1); corner(x, 84, H - 84, 1, -1); corner(x, W - 84, H - 84, -1, -1);
    /* الشعار */
    const logo = await img('images/logo.jpg');
    if (logo) {
      x.save(); x.beginPath(); x.arc(W / 2, 175, 82, 0, Math.PI * 2); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.clip();
      const s = Math.max(164 / logo.width, 164 / logo.height); x.drawImage(logo, W / 2 - logo.width * s / 2, 175 - logo.height * s / 2, logo.width * s, logo.height * s); x.restore();
      x.strokeStyle = C.gold; x.lineWidth = 5; x.beginPath(); x.arc(W / 2, 175, 84, 0, Math.PI * 2); x.stroke();
    }
    x.fillStyle = C.goldT; x.font = '700 30px Tajawal'; x.fillText('أكاديمية رحلة أهل البقرة', W / 2, 300);
    x.fillStyle = C.deep; x.font = '700 84px Cairo'; x.fillText('شهادة تقدير', W / 2, 400);
    x.strokeStyle = C.gold; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2 - 170, 430); x.lineTo(W / 2 + 170, 430); x.stroke();
    x.fillStyle = C.mute; x.font = '500 34px Tajawal'; x.fillText('تتشرّف الأكاديمية بأن تمنح الطالبة', W / 2, 495);
    x.fillStyle = C.nav; x.font = '700 72px Cairo'; x.fillText(c.student || '', W / 2, 590);
    x.fillStyle = C.deep; x.font = '700 44px Cairo';
    let y = 670; wrap(x, c.title, W - 360).slice(0, 2).forEach(l => { x.fillText(l, W / 2, y); y += 60; });
    x.fillStyle = C.ink; x.font = '500 32px Tajawal';
    y += 4; wrap(x, c.reason, W - 420).slice(0, 3).forEach(l => { x.fillText(l, W / 2, y); y += 48; });
    /* الأسفل: التاريخ يمينًا، والمعلمة يسارًا، ورقم الشهادة في المنتصف */
    const by = H - 175;
    x.font = '700 28px Tajawal'; x.fillStyle = C.goldT;
    x.textAlign = 'right'; x.fillText('التاريخ', W - 170, by);
    x.textAlign = 'left'; x.fillText('المعلمة', 170, by);
    x.font = '500 30px Tajawal'; x.fillStyle = C.ink;
    x.textAlign = 'right'; x.fillText(dateAr(c.date), W - 170, by + 46); const hj = hijri(c.date); if (hj) { x.font = '500 24px Tajawal'; x.fillStyle = C.mute; x.fillText(hj, W - 170, by + 84); }
    x.font = '700 32px Cairo'; x.fillStyle = C.ink; x.textAlign = 'left'; x.fillText(c.by || '', 170, by + 48);
    x.textAlign = 'center'; x.font = '500 24px Tajawal'; x.fillStyle = C.mute; x.direction = 'ltr'; x.fillText(c.no || '', W / 2, H - 100); x.direction = 'rtl';
    x.fillText('رقم الشهادة', W / 2, H - 132);
    return cv;
  }
  const blob = cv => new Promise(r => cv.toBlob(r, 'image/png'));
  const fname = c => `شهادة-${(c.student || '').replace(/\s+/g, '-')}-${c.no}.png`;

  /* مشاركة الصورة: على الموبايل مباشرة لواتساب، وإلا تحميل + فتح المحادثة */
  async function share(c, waUrl) {
    const cv = await draw(c), b = await blob(cv), file = new File([b], fname(c), { type: 'image/png' });
    const text = `مبارك يا ${c.student}! شهادة تقدير من أكاديمية رحلة أهل البقرة: ${c.title}`;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    }
    download(b, fname(c));
    if (waUrl) window.open(waUrl + (waUrl.includes('?') ? '&' : '?') + 'text=' + encodeURIComponent(text + '\n(الشهادة مرفقة كصورة)'), '_blank', 'noopener');
    return 'download';
  }
  function download(b, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  async function save(c) { const cv = await draw(c); download(await blob(cv), fname(c)); }
  return { draw, share, save };
})();
