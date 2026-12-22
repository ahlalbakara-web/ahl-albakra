/* أدوات مشتركة للواجهة */
window.UI = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  /* عزل الأرقام والنطاقات والنسب والتواريخ عن اتجاه النص حتى لا تنعكس في الصفحات العربية */
  const num = n => `<bdi class="bnum">${ar(n)}</bdi>`;
  const pct = n => `<bdi class="bnum">${ar(n)}٪</bdi>`;
  const rng = (a, b) => `<bdi class="bnum">${ar(a)}–${ar(b)}</bdi>`;
  const MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const dateAr = s => { if (!s) return ''; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return (d && MON[m - 1]) ? `<bdi class="bnum">${ar(d)} ${MON[m - 1]} ${ar(y)}</bdi>` : esc(s); };
  /* هيكل تحميل يحافظ على شكل الصفحة بدل صفحة فارغة */
  const skel = () => '<div class="skel" role="status" aria-label="جارٍ التحميل"><i></i><i></i><i></i><span class="sr">جارٍ التحميل…</span></div>';
  /* يلوّن الاقتباسات القرآنية ﴿...﴾ داخل نصوص الشرح */
  const rich = s => esc(s).replace(/﴿([^﴾]*)﴾/g, '<span class="qq">﴿$1﴾</span>');
  /* كلمات الرسم العثماني تُعرض بخط المصحف دائمًا، وإلا تتقطع حروفها في خطوط الواجهة */
  const UTH = /[\u0610-\u061A\u064B-\u065F\u0670\u0671\u06CC\u06D6-\u06ED\u08D3-\u08FF]/;
  const qf = s => esc(s).replace(/[^\s«»()\[\]،:؛]+/g, w => UTH.test(w) ? `<span class="qw">${w}</span>` : w).replace(/<\/span>(\s+)<span class="qw">/g, '$1').replace(/[٠-٩]+(?:[–\/-][٠-٩]+)*/g, m => `<bdi class="bnum">${m}</bdi>`);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const ST = { new: 'لم تبدأ', doing: 'قيد الحفظ', review: 'تحتاج مراجعة', saved: 'محفوظة', master: 'متقنة' };
  const KIND = { link: 'ربط', rule: 'قاعدة', count: 'تكرار ومتشابه', key: 'مفتاح حفظ', meaning: 'معنى وتدبر', tip: 'تنبيه مهم' };
  const stBadge = s => `<span class="st st-${s}">${ST[s]}</span>`;

  const ICON = {
    leaf: 'M5 19c8 0 14-6 14-14-8 0-14 6-14 14zm0 0 7-7',
    lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
    mask: 'M3 8c3-2 15-2 18 0 0 6-3 10-9 10S3 14 3 8zm5 3h3m2 0h3',
    flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-5 1-8z',
    call: 'M4 10v4h3l5 4V6L7 10H4zm12-1a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12',
    tree: 'M12 21v-6m0 0c-4 0-7-3-7-6a7 7 0 0 1 14 0c0 3-3 6-7 6z',
    book: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zm0 0v14',
    grid: 'M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z',
    eyeoff: 'M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a15 15 0 0 1-3 3.4M6.4 7.4C4.3 8.9 3 12 3 12s4 6 9 6c1.4 0 2.7-.4 3.8-1',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    map: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm14 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm14 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7 7l3 3m4 0 3-3M7 17l3-3m4 0 3 3',
    scroll: 'M8 3h10a2 2 0 0 1 2 2v12H10v2a2 2 0 0 1-4 0V5a2 2 0 0 0-2-2h4zm2 5h6m-6 4h6',
    target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
    chart: 'M4 20h16M7 16v-4m5 4V8m5 8v-6',
    calendar: 'M5 5h14v15H5zM5 10h14M9 3v4m6-4v4',
    award: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zm-4 4 1-5m7 5-1-5m-7 5 4-2 4 2',
    users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-6 10c0-3.3 2.7-6 6-6s6 2.7 6 6m1-10a3 3 0 1 0 0-6m2 16c0-2.6-1.3-4.6-3-5.5',
    shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
    home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
    play: 'M7 5l12 7-12 7z',
    pause: 'M7 5h4v14H7zm6 0h4v14h-4z',
    stop: 'M6 6h12v12H6z',
    flag: 'M5 21V4m0 0h11l-2 4 2 4H5',
    chev: 'M6 9l6 6 6-6',
    zin: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm9 2-4-4M8 11h6m-3-3v6',
    zout: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm9 2-4-4M8 11h6',
    fit: 'M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4',
    full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'
  };
  const icon = (k, col = 'currentColor') => `<svg viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[k]}"/></svg>`;

  function modal(html) {
    $('#modalBody').innerHTML = html; $('#modal').hidden = false; $('#modalX').focus();
  }
  function closeModal() { $('#modal').hidden = true; }

  /* التلاوة بصوت الحصري (everyayah). إذا منعها المتصفح أو بيئة المعاينة تظهر وصلة بديلة */
  let audio = null, left = 0, paused = false, curN = 0, onAudio = null, active = false, gen = 0, seqState = null, preload = null;
  /* عنصر صوت واحد عالمي يعاد استخدامه لكل الآيات: لا يُدمَّر بالتنقل داخل المنصة،
     وبقاؤه نفسه يساعد المتصفح على إبقاء التلاوة والشاشة مقفولة/في الخلفية */
  const player = () => { if (!audio) { audio = new Audio(); audio.preload = 'auto'; audio.setAttribute('playsinline', ''); } return audio; };
  const url = n => `https://everyayah.com/data/Husary_128kbps/002${String(n).padStart(3, '0')}.mp3`;
  /* مشغل صغير ثابت أسفل الشاشة يظهر أثناء التلاوة، حتى لا تبحث الطالبة عن الأزرار */
  const mini = document.createElement('div');
  mini.className = 'mini no-print'; mini.hidden = true; mini.setAttribute('role', 'region'); mini.setAttribute('aria-label', 'مشغل التلاوة');
  mini.innerHTML = '<span class="mini-ic"></span><span class="mini-t"></span><button class="btn sm" data-m="pp"></button><button class="btn sm" data-m="stop" aria-label="إنهاء التلاوة"></button>';
  document.body.appendChild(mini);
  const emit = st => {
    mini.hidden = st === 'stop';
    if (st !== 'stop') {
      mini.querySelector('.mini-ic').innerHTML = icon('call');
      mini.querySelector('.mini-t').innerHTML = `الحصري · <b>الآية ${ar(curN)}</b>${seqState ? ` · التكرار ${ar(seqState.round)}${seqState.total ? ' من ' + ar(seqState.total) : ' · مستمر'}` : ''}${paused ? ' (متوقفة)' : ''}`;
      mini.querySelector('[data-m=pp]').innerHTML = paused ? icon('play') + ' متابعة' : icon('pause') + ' إيقاف مؤقت';
      mini.querySelector('[data-m=stop]').innerHTML = icon('stop');
    }
    try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = st === 'stop' ? 'none' : paused ? 'paused' : 'playing'; } catch (e) {}
    if (onAudio) onAudio(st, curN);
  };
  mini.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; b.dataset.m === 'pp' ? toggle() : stop(); };
  function play(n, times, onFail) {
    stop(); const g = gen; left = times || 1; curN = n; paused = false; active = true;
    mediaSession('سورة البقرة · الآية ' + n);
    const a = player(); a.src = url(n);
    a.onended = () => { if (g !== gen) return; if (--left > 0) { a.currentTime = 0; a.play().catch(() => {}); } else stop(); };
    const fail = () => { if (g !== gen) return; stop(); onFail && onFail(url(n)); };
    a.onerror = fail;
    a.play().then(() => { if (g === gen) emit('play'); }).catch(fail);
  }
  function stop() { const was = active || seqOn; gen++; if (audio) { audio.onended = audio.onerror = null; audio.pause(); audio.removeAttribute('src'); } seqOn = false; seqState = null; active = false; paused = false; preload = null; if (was) emit('stop'); }

  /* تلاوة متتابعة لمجموعة آيات (الصفحة كاملة) آية بعد آية */
  let seqOn = false;
  function mediaSession(title) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title, artist: 'الشيخ محمود خليل الحصري', album: 'رحلة أهل البقرة' });
      navigator.mediaSession.setActionHandler('play', resume);
      navigator.mediaSession.setActionHandler('pause', pause);
      navigator.mediaSession.setActionHandler('stop', stop);
    } catch (e) {}
  }
  function playSeq(list, o) {
    stop(); const g = gen; seqOn = true; active = true; paused = false; let i = 0;
    /* 0 = تكرار مستمر بلا نهاية. انتبه: `o.repeat || 1` كان يحوّل 0 إلى 1 فيقف بعد مرة واحدة */
    const total = o.repeat === 0 ? 0 : (+o.repeat || 1);
    seqState = { round: 1, total, title: o.title || 'تلاوة الصفحة' };
    mediaSession(seqState.title);
    o.onRepeat && o.onRepeat(seqState.round, total);
    const next = tries => {
      if (!seqOn || g !== gen) return;
      if (i >= list.length) {
        if (total === 0 || seqState.round < total) { seqState.round++; i = 0; o.onRepeat && o.onRepeat(seqState.round, total); }
        else { stop(); o.onEnd && o.onEnd(); return; }
      }
      const n = list[i]; curN = n; o.onVerse && o.onVerse(n);
      const a = player(); a.src = url(n);
      /* تجهيز الآية التالية مسبقًا (مع الالتفاف لأول الصفحة عند التكرار) لتقليل الفجوات في الخلفية */
      const nx = list[i + 1] !== undefined ? list[i + 1] : (total === 0 || seqState.round < total ? list[0] : null);
      if (nx) { preload = new Audio(url(nx)); preload.preload = 'auto'; }
      a.onended = () => { if (g === gen) { i++; next(0); } };
      const fail = () => {
        if (g !== gen || !seqOn) return;
        /* عطل شبكة عابر في الخلفية لا ينهي التكرار: إعادة محاولة الآية نفسها مرتين */
        if ((tries || 0) < 2) setTimeout(() => { if (g === gen && seqOn) next((tries || 0) + 1); }, 900);
        else { stop(); o.onFail && o.onFail(url(n), n); }
      };
      a.onerror = fail;
      a.play().then(() => { if (g === gen) emit('play'); }).catch(fail);
    };
    next(0);
  }
  const pause = () => { if (active && audio) { audio.pause(); paused = true; emit('pause'); } };
  const resume = () => { if (active && audio) { audio.play().catch(() => {}); paused = false; emit('play'); } };
  const toggle = () => paused ? resume() : pause();
  const playing = () => active;
  const audioState = () => ({ active, paused, verse: curN, seq: seqOn, round: seqState ? seqState.round : 0, total: seqState ? seqState.total : 1 });

  /* حجم خط القراءة (التفسير ونص الآيات والاختبارات)، يُحفظ على الجهاز */
  const FS = 'ahl-albaqarah-staging-fs', FSV = [0.9, 1, 1.15, 1.3, 1.45];
  let fs = 1; try { fs = +localStorage.getItem(FS) || 1; } catch (e) {}
  const applyFs = () => { document.documentElement.style.setProperty('--fz', fs); document.querySelectorAll('.fsz b').forEach(b => b.innerHTML = pct(Math.round(fs * 100))); document.querySelectorAll('.fsz [data-fs]').forEach(b => b.disabled = +b.dataset.fs > 0 ? fs >= FSV[FSV.length - 1] : fs <= FSV[0]); };
  const fsCtl = () => `<div class="fsz no-print" role="group" aria-label="حجم خط القراءة"><span>حجم الخط</span><button class="btn sm" data-fs="-1" aria-label="تصغير الخط">أ−</button><b>${pct(Math.round(fs * 100))}</b><button class="btn sm" data-fs="1" aria-label="تكبير الخط">أ+</button></div>`;
  document.addEventListener('click', e => {
    const b = e.target.closest('.fsz [data-fs]'); if (!b) return;
    let i = FSV.indexOf(fs); if (i < 0) i = 1;
    fs = FSV[Math.min(FSV.length - 1, Math.max(0, i + +b.dataset.fs))];
    try { localStorage.setItem(FS, fs); } catch (er) {} applyFs();
  });
  applyFs();

  /* تلميح يظهر مرة واحدة فقط على الجهاز */
  const hint = k => { try { const K = 'ahl-albaqarah-staging-hint-' + k; if (localStorage.getItem(K)) return false; localStorage.setItem(K, '1'); } catch (e) {} return true; };
  /* تاريخ نسبي: اليوم، أمس، منذ ٣ أيام */
  const ago = d => {
    if (!d) return '';
    const [y, m, dd] = d.split('-').map(Number), t = new Date(), a = Date.UTC(y, m - 1, dd), b = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate());
    const n = Math.round((b - a) / 864e5);
    return n <= 0 ? 'اليوم' : n === 1 ? 'أمس' : n === 2 ? 'منذ يومين' : n <= 10 ? 'منذ ' + ar(n) + ' أيام' : n <= 30 ? 'منذ ' + ar(n) + ' يومًا' : dateAr(d);
  };

  /* سحب أفقي باللمس: يمينًا للتالي ويسارًا للسابق (اتجاه تقليب المصحف) */
  function swipe(node, onNext, onPrev, ok) {
    let x0, y0;
    node.addEventListener('touchstart', e => { if (e.touches.length !== 1) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    node.addEventListener('touchend', e => {
      if (x0 == null || (ok && !ok())) return;
      const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx > 0 ? onNext : onPrev)();
    }, { passive: true });
  }

  /* قائمة اختيار مخصصة: الخيار الذي يقف عليه المؤشر يظهر بوضوح دائمًا (بدل قائمة المتصفح) */
  function dropdown(sel) {
    if (sel._dd) return sel._dd;
    const wrap = document.createElement('div'); wrap.className = 'dd' + (sel.classList.contains('inp') ? ' inp' : '');
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'dd-btn';
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    if (sel.getAttribute('aria-label')) btn.setAttribute('aria-label', sel.getAttribute('aria-label'));
    const list = document.createElement('ul'); list.className = 'dd-list'; list.setAttribute('role', 'listbox'); list.hidden = true;
    sel.parentNode.insertBefore(wrap, sel); wrap.append(sel, btn, list); sel.hidden = true; sel.tabIndex = -1;
    let act = 0;
    const opts = () => [...sel.options];
    function sync() {
      const o = sel.options[sel.selectedIndex];
      btn.innerHTML = `<span>${qf(o ? o.text : '')}</span>${icon('chev')}`;
    }
    function draw() {
      list.innerHTML = opts().map((o, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel.selectedIndex}" class="${o.disabled ? 'off' : ''} ${i === act ? 'act' : ''}">${qf(o.text)}</li>`).join('');
    }
    function open() { act = Math.max(0, sel.selectedIndex); draw(); list.hidden = false; btn.setAttribute('aria-expanded', 'true'); const a = list.querySelector('.act'); if (a) a.scrollIntoView({ block: 'nearest' }); document.addEventListener('pointerdown', outside, true); }
    function close() { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', outside, true); }
    function outside(e) { if (!wrap.contains(e.target)) close(); }
    function choose(i) { const o = sel.options[i]; if (!o || o.disabled) return; close(); if (sel.selectedIndex !== i) { sel.selectedIndex = i; sync(); sel.dispatchEvent(new Event('change', { bubbles: true })); } btn.focus(); }
    const move = d => { const n = opts().length; let i = act; do { i = (i + d + n) % n; } while (sel.options[i].disabled && i !== act); act = i; draw(); const a = list.querySelector('.act'); if (a) a.scrollIntoView({ block: 'nearest' }); };
    btn.onclick = () => list.hidden ? open() : close();
    btn.onkeydown = e => {
      if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); if (list.hidden) open(); else move(e.key === 'ArrowDown' ? 1 : -1); }
      else if ((e.key === 'Enter' || e.key === ' ') && !list.hidden) { e.preventDefault(); choose(act); }
      else if (e.key === 'Escape') close();
    };
    list.onpointermove = e => { const li = e.target.closest('li'); if (li && +li.dataset.i !== act) { act = +li.dataset.i; list.querySelectorAll('li').forEach(x => x.classList.toggle('act', +x.dataset.i === act)); } };
    list.onclick = e => { const li = e.target.closest('li'); if (li) choose(+li.dataset.i); };
    sync();
    return (sel._dd = { sync, close });
  }
  const enhance = root => (root || document).querySelectorAll('select').forEach(dropdown);
  /* الأقسام تعيد رسم أجزاء منها، فنحوّل أي قائمة جديدة تلقائيًا */
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.tagName === 'SELECT') dropdown(n); else if (n.querySelector) n.querySelectorAll('select').forEach(dropdown); } }))).observe(document.body, { childList: true, subtree: true });

  return { $, $$, esc, qf, ar, num, pct, rng, dateAr, skel, rich, shuffle, ST, KIND, stBadge, icon, modal, closeModal, play, stop, playSeq, pause, resume, toggle, playing, audioState, enhance, dropdown, audioUrl: url, fsCtl, swipe, hint, ago, set onAudio(f) { onAudio = f; } };
})();
/* أيقونات الشريط الجانبي وبطاقات الأقسام */
document.querySelectorAll('.ic[data-ic]').forEach(e => { e.innerHTML = UI.icon(e.dataset.ic); });
