/* الشهادة: تصميم ندى (../images/cert-bg.jpg) خلفيةً، وتُكتب فوقه البيانات، فتخرج صورة PNG بدقة 2982×2110 تُرسل على واتساب.
   على الموبايل: زر المشاركة يرسل الصورة مباشرة لواتساب.
   على الكمبيوتر: تُنسخ الصورة ويُفتح واتساب، فتلصقها المعلمة في محادثة الطالبة (Ctrl+V). وإن تعذّر النسخ تُحمَّل الصورة. */
window.Cert = (() => {
  const W = 1491, H = 1055, K = 2;   /* إحداثيات التصميم الأصلي 1491×1055، والصورة بضعف الدقة */
  const C = { green: '#1E4D17', title: '#174A12', gold: '#B8892E', goldT: '#74571C', rose: '#844545', ink: '#1C2418', mute: '#4A5244' };
  const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const dateAr = iso => { const [y, m, d] = iso.split('-').map(Number); return ar(d) + '/' + ar(m) + '/' + ar(y); };
  const hijri = iso => { try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso + 'T12:00:00')); } catch (e) { return ''; } };
  const img = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

  function wrap(ctx, text, maxW) {
    const out = [];
    String(text || '').split(/\n+/).forEach(par => {
      const words = par.split(/\s+/).filter(Boolean); let line = '';
      words.forEach(w => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; });
      if (line) out.push(line);
    });
    return out;
  }
  /* يصغّر الخط حتى يدخل النص في العرض المتاح */
  const fit = (x, t, wt, fs, min, maxW, fam = 'Cairo') => { x.font = `${wt} ${fs}px ${fam}`; while (x.measureText(t).width > maxW && fs > min) { fs -= 2; x.font = `${wt} ${fs}px ${fam}`; } return fs; };

  async function draw(c) {
    try { await Promise.all(['700 40px Cairo', '600 34px Cairo', '500 24px Tajawal', '700 24px Tajawal'].map(f => document.fonts.load(f, 'أبجد'))); } catch (e) {}
    const cv = document.createElement('canvas'); cv.width = W * K; cv.height = H * K;
    const x = cv.getContext('2d'); x.scale(K, K); x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.imageSmoothingQuality = 'high';
    const bg = await img('../images/cert-bg.jpg');
    if (bg) x.drawImage(bg, 0, 0, W, H); else { x.fillStyle = '#FBF5EC'; x.fillRect(0, 0, W, H); }
    /* السطر التمهيدي (مكتوب هنا لتصحيح «بمنج» إلى «بمنح» في التصميم) */
    x.fillStyle = C.green; x.font = '700 31px Cairo'; x.fillText('تتشرّف الأكاديمية بمنح هذه الشهادة إلى', W / 2, 393);
    /* اسم الطالبة داخل الإطار */
    const name = c.student || '';
    const nf = fit(x, name, 700, 58, 34, 660);
    x.fillStyle = C.title; x.fillText(name, W / 2, 482 + nf * .36);
    /* السبب كما كتبته المعلمة (والعنوان لو كانت شهادة قديمة) */
    let y0 = 572, room = 3;
    if (c.title) { fit(x, c.title, 700, 36, 26, 820); x.fillStyle = C.rose; x.fillText(c.title, W / 2, 600); y0 = 630; room = 2; }
    const maxW = 900; let rf = c.title ? 28 : 34, lines;
    do { x.font = `600 ${rf}px Cairo`; lines = wrap(x, c.reason, maxW); if (lines.length <= room) break; rf -= 2; } while (rf > 22);
    lines = lines.slice(0, room); const lh = rf * 1.65;
    const mid = c.title ? 668 : 655;
    let y = mid - (lines.length - 1) * lh / 2 + rf * .36;
    x.fillStyle = C.ink; lines.forEach(l => { x.fillText(l, W / 2, y); y += lh; });
    /* تحت «المعلمة» و«التاريخ» */
    const cL = 415, cR = 1078, by = 868;
    fit(x, c.by || '', 700, 28, 20, 250);
    x.fillStyle = C.ink; x.fillText(c.by || '', cL, by);
    x.font = '700 28px Cairo'; x.fillText(dateAr(c.date), cR, by);
    const hj = hijri(c.date); if (hj) { x.font = '500 21px Tajawal'; x.fillStyle = C.mute; x.fillText(hj, cR, by + 36); }
    /* رقم الشهادة تحت اسم المعلمة */
    x.font = '500 19px Tajawal'; x.fillStyle = C.mute; x.fillText('رقم الشهادة', cL, by + 36);
    x.direction = 'ltr'; x.font = '700 20px Tajawal'; x.fillStyle = C.goldT; x.fillText(c.no || '', cL, by + 62); x.direction = 'rtl';
    return cv;
  }
  const blob = cv => new Promise(r => cv.toBlob(r, 'image/png'));
  const fname = c => `شهادة-${(c.student || '').replace(/\s+/g, '-')}-${c.no}.png`;
  const png = c => draw(c).then(blob);

  /* المشاركة. ready = وعد بالصورة جاهزة مسبقًا حتى يبقى الضغط سريعًا */
  async function share(c, waUrl, ready) {
    const bp = ready || png(c);
    const text = `مبارك يا ${c.student}! شهادة تقدير من أكاديمية رحلة أهل البقرة`;
    const ua = navigator.userAgentData, mobile = ua ? ua.mobile : (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)));
    if (mobile && navigator.canShare) {
      const b = await bp, file = new File([b], fname(c), { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; } }
    }
    /* كمبيوتر: نسخ الصورة ثم فتح واتساب (رابط واتساب لا يستطيع إرفاق صورة بنفسه) */
    let copied = null;
    if (navigator.clipboard && window.ClipboardItem) { try { copied = navigator.clipboard.write([new ClipboardItem({ 'image/png': bp })]).then(() => true, () => false); } catch (e) { copied = null; } }
    if (waUrl) window.open(waUrl, '_blank', 'noopener');
    if (copied && await copied) return 'copied';
    download(await bp, fname(c)); return 'download';
  }
  function download(b, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  async function save(c) { download(await png(c), fname(c)); }
  return { draw, share, save, png };
})();
