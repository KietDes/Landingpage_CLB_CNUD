/* T&A Lab landing page. Nội dung lấy từ Google Sheet quản lý, bản lưu nằm ở data/site.json */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
root.classList.add('js');
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter(k => k != null && k !== false && k !== ''));
  return n;
};
const icon = id => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + id); s.append(u); return s; };
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]/g, '');
const safe = u => { u = String(u ?? '').trim(); if (!u) return ''; if (/^(https?:|tel:|mailto:|#)/i.test(u)) return u; return /^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith('//') ? '' : u; };
const shown = r => !['an', 'khong', 'false', '0'].includes(norm(r.hienthi));
const isHot = r => ['co', 'true', '1', 'x', 'noibat'].includes(norm(r.noibat));

/* ---------- dữ liệu ---------- */
let tabs = {}, media = {}, src = {};
const cfg = (k, d = '') => { const r = (tabs.CauHinh || []).find(r => r.ma === k); return r && r.noidung !== undefined && r.noidung !== '' ? r.noidung : d; };
const rows = t => (tabs[t] || []).filter(shown);
function parseCSV(t) {
  const out = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); out.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out;
}
function toRows(csv) {
  const g = parseCSV(csv), h = g.findIndex(r => r.some(c => ['hienthi', 'ma'].includes(norm(c))));
  if (h < 0) return null;
  const keys = g[h].map(norm);
  return g.slice(h + 1).map(r => { const o = {}; keys.forEach((k, i) => { if (k && !k.startsWith('xemtruoc') && !k.startsWith('ghichu')) o[k] = (r[i] ?? '').trim(); }); return o; })
    .filter(o => Object.entries(o).some(([k, v]) => v && !['hienthi', 'noibat', 'co', 'ma'].includes(k)));
}

/* ---------- ảnh và video ---------- */
const ytId = u => (u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/) || [])[1];
const driveId = u => (u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=|thumbnail\?(?:.*&)?id=)([\w-]{20,})/) || [])[1];
const isFb = u => /(^|\/\/|\.)(facebook\.com|fb\.watch|fb\.com)\//i.test(u);
const isFbVid = u => isFb(u) && /(\/reel\/|\/videos?\/|\/watch|fb\.watch|\/share\/[vr]\/)/i.test(u);
const isImg = u => /\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(u) || /googleusercontent\.com\//.test(u);
const isVid = u => !!ytId(u) || isFbVid(u) || /tiktok\.com\/.+\/video\/\d+/.test(u) || /\.(mp4|webm)(\?|$)/i.test(u);
function frameOf(u) {
  const y = ytId(u); if (y) return ['https://www.youtube-nocookie.com/embed/' + y + '?autoplay=1&rel=0', ''];
  const t = u.match(/tiktok\.com\/.+\/video\/(\d+)/); if (t) return ['https://www.tiktok.com/embed/v2/' + t[1], 'post'];
  if (isFbVid(u)) return ['https://www.facebook.com/plugins/video.php?show_text=false&autoplay=true&width=1100&href=' + encodeURIComponent(u), ''];
  if (isFb(u)) return ['https://www.facebook.com/plugins/post.php?show_text=true&width=500&href=' + encodeURIComponent(u), 'post'];
  return null;
}
const direct = u => { u = safe(u); const d = driveId(u); return d ? 'https://drive.google.com/thumbnail?sz=w1600&id=' + d : u; };
function picturesOf(link, list) {
  const own = String(list || '').split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
  const out = own.flatMap(u => (isImg(u) || driveId(u) || !/^https?:/i.test(u)) ? [direct(u)] : (media[u]?.imgs || []));
  if (out.length) return out.filter(Boolean);
  for (const u of [].concat(link).filter(Boolean)) {
    if (media[u]?.imgs?.length) return media[u].imgs;
    if (ytId(u)) return ['https://i.ytimg.com/vi/' + ytId(u) + '/hqdefault.jpg'];
    if (isImg(u) || driveId(u)) return [direct(u)];
  }
  return [];
}
const local = s => /^assets\/(img|auto)\/.+\.webp$/.test(s) && !/-(520|800)\.webp$/.test(s);
function img(srcUrl, alt, sizes) {
  const n = el('img', { src: srcUrl, alt: alt || '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  if (local(srcUrl)) { n.srcset = srcUrl.replace('.webp', '-800.webp') + ' 800w, ' + srcUrl + ' 1600w'; n.sizes = sizes || '(max-width:700px) 92vw, 600px'; }
  n.addEventListener('error', () => { if (n.srcset) { n.removeAttribute('srcset'); n.src = srcUrl; } else n.replaceWith(blank()); });
  return n;
}
const blank = () => el('span', { class: 'blank' }, el('i', { class: 'mk head' }));
const playTag = t => el('span', { class: 'play' }, icon('play'), t || 'Xem video');

/* ---------- khung xem ảnh ---------- */
const lb = $('#lb'); let L = [], at = 0, resume = false;
function show(i) {
  at = (i + L.length) % L.length; const it = L[at], st = $('#lb-stage'); st.replaceChildren();
  if (it.frame) { st.append(el('iframe', { src: it.frame[0], class: it.frame[1] || null, title: it.cap || 'Video', allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen; web-share', allowfullscreen: true })); if (!audio.paused) { resume = true; audio.pause(); } }
  else st.append(el('img', { src: it.src, alt: it.cap || '' }));
  $('#lb-cap').textContent = it.cap || ''; const a = $('#lb-link'); a.hidden = !it.link; if (it.link) a.href = it.link;
  $('#lb-p').hidden = $('#lb-n').hidden = L.length < 2;
}
function openLb(list, i = 0) { L = list; if (!L.length) return; if (!lb.open) lb.showModal(); show(i); }
lb.addEventListener('close', () => { $('#lb-stage').replaceChildren(); if (resume) { resume = false; play(); } });
lb.addEventListener('click', e => { if (e.target === lb || e.target.id === 'lb-stage') lb.close(); });
$('#lb-x').onclick = () => lb.close(); $('#lb-p').onclick = () => show(at - 1); $('#lb-n').onclick = () => show(at + 1);
lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });

/* ---------- các phần ---------- */
const zalo = () => 'https://zalo.me/' + cfg('zalo', '0946734111').replace(/^https?:\/\/zalo\.me\//, '').replace(/[^\w]/g, '');
function rConfig() {
  $$('[data-cfg]').forEach(n => { const v = cfg(n.dataset.cfg); if (v && n.textContent !== v) n.textContent = v; });
  $$('[data-cfg-img]').forEach(n => { const v = cfg(n.dataset.cfgImg); if (v && n.getAttribute('src') !== v) n.replaceWith(Object.assign(img(direct(v), n.alt, '(max-width:900px) 92vw, 60vw'), {})); });
  $$('[data-zalo]').forEach(n => { n.href = zalo(); });
  const [la, ln] = coord(); $('#direct').href = 'https://www.google.com/maps/dir/?api=1&destination=' + la + ',' + ln;
  const li = (ic, node) => el('li', {}, icon(ic), node), tel = cfg('dien_thoai', '094 673 41 11'), fb = safe(cfg('facebook', 'https://www.facebook.com/lhub304'));
  $('#contact').replaceChildren(...[
    li('pin', el('span', {}, cfg('dia_chi'))),
    li('phone', el('a', { href: 'tel:' + tel.replace(/[^\d+]/g, '') }, tel)),
    cfg('email') && li('mail', el('a', { href: 'mailto:' + cfg('email') }, cfg('email'))),
    fb && li('fb', el('a', { href: fb, target: '_blank', rel: 'noopener' }, cfg('facebook_ten', 'facebook.com/lhub304')))].filter(Boolean));
}
const iconFor = t => { t = norm(t); return /robot|ai/.test(t) && !/tai/.test(t) ? 'robot' : /iot|nhung/.test(t) ? 'iot' : /3d/.test(t) ? '3d' : /laptrinh|phanmem|web/.test(t) ? 'code' : /truyenthong|media/.test(t) ? 'cam' : 'team'; };
function rPeople() {
  const box = $('#people'), P = rows('NhanSu'), lvl = r => { const v = norm(r.vitri); return v.includes('truongnhom') ? 3 : /chunhiem|phochu/.test(v) ? 2 : 1; };
  const card = (r, l) => {
    const pic = safe(r.anh), team = l === 3 ? r.nhom : '', title = r.hovaten || team || r.vitri, role = r.hovaten ? (team ? r.vitri + ' ' + team : r.vitri) : (team ? r.vitri : '');
    const link = safe(r.linkcanhan);
    return el('article', { class: 'per' + (norm(r.vitri) === 'chunhiem' ? ' lead-card' : '') },
      pic ? el('img', { class: 'ava', src: direct(pic), alt: r.hovaten || '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : el('span', { class: 'ico' }, icon(team ? iconFor(team) : 'team')),
      el('h3', {}, link ? el('a', { href: link, target: '_blank', rel: 'noopener' }, title) : title), role && el('p', { class: 'role' }, role), r.nhiemvu && el('p', {}, r.nhiemvu));
  };
  const out = [];
  for (const l of [1, 2, 3]) {
    const g = P.filter(r => lvl(r) === l); if (!g.length) continue;
    if (out.length) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'link'); s.setAttribute('aria-hidden', 'true'); out.push(s); }
    const d = el('div', { class: 'lv ' + (l === 3 ? 'lv-teams' : 'lv-top') }, g.map(r => card(r, l))); d.style.setProperty('--n', g.length); out.push(d);
  }
  box.replaceChildren(...out); wires();
}
function wires() {
  $$('.link', $('#people')).forEach(s => {
    const a = s.previousElementSibling, b = s.nextElementSibling, R = s.getBoundingClientRect(); if (!R.width) return;
    const H = R.height, top = b.children[0]?.offsetTop, mid = n => { const r = n.getBoundingClientRect(); return r.left + r.width / 2 - R.left; };
    const kids = [...b.children].filter(n => n.offsetTop === top).map(mid), x0 = R.width / 2, k = H / 2, c = Math.min(12, k - 2);
    s.setAttribute('viewBox', `0 0 ${R.width} ${H}`); s.replaceChildren();
    const add = d => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); };
    const pa = [...a.children].map(mid);
    if (pa.length > 1) pa.forEach(x => add(Math.abs(x - x0) < 2 ? `M${x} 0V${k}` : `M${x} 0V${k - c}l${x < x0 ? c : -c} ${c}H${x0}`)); else add(`M${x0} 0V${k}`);
    kids.forEach(x => add(Math.abs(x - x0) < 2 ? `M${x0} ${k}V${H}` : `M${x0} ${k}H${x < x0 ? x + c : x - c}l${x < x0 ? -c : c} ${c}V${H}`));
  });
}
const dateOf = s => { const m = String(s || '').match(/(?:(\d{1,2})[\/.-])?(?:(\d{1,2})[\/.-])?(\d{4})$/), iso = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (iso) return { d: +iso[3], m: +iso[2], y: +iso[1] }; if (!m) return { y: 0, m: 0, d: 0 }; return m[2] ? { d: +m[1], m: +m[2], y: +m[3] } : { d: 0, m: +(m[1] || 0), y: +m[3] }; };
const sayDate = t => t.d ? `${t.d} tháng ${t.m}, ${t.y}` : t.m ? `Tháng ${t.m}, ${t.y}` : String(t.y || '');
let allYears = false;
function rEvents() {
  const E = rows('SuKien').map(r => ({ r, t: dateOf(r.ngay) })).filter(e => e.r.tensukien).sort((a, b) => b.t.y - a.t.y || b.t.m - a.t.m || b.t.d - a.t.d);
  const years = [...new Set(E.map(e => e.t.y))], keep = +cfg('so_nam_hien', '3') || 3, vis = allYears ? years : years.slice(0, keep);
  $('#events').replaceChildren(...vis.map(y => el('div', { class: 'year' }, el('p', { class: 'y' }, y || 'Khác'), el('div', { class: 'ev-list' }, E.filter(e => e.t.y === y).map(eventCard)))));
  const b = $('#more-events'); b.hidden = allYears || years.length <= keep;
}
function eventCard({ r, t }) {
  const link = safe(r.linkbaiviet), vid = safe(r.linkvideo) || (isVid(link) ? link : ''), pics = picturesOf([link, vid], r.anh), hot = isHot(r), cap = r.tensukien;
  const items = pics.map(p => ({ src: p, cap, link })); if (vid) items.unshift({ frame: frameOf(vid) || [vid, ''], cap, link }); else if (!pics.length && link && frameOf(link)) items.push({ frame: frameOf(link), cap, link });
  const view = hot ? pics.slice(0, pics.length >= 4 ? 4 : 1) : pics.slice(0, 1), off = vid ? 1 : 0;
  const shot = (p, i) => el('button', { class: 'shot', type: 'button', 'aria-label': (vid && !i ? 'Xem video: ' : 'Xem ảnh: ') + cap, onclick: () => items.length ? openLb(items, vid && !i ? 0 : i + off) : link && window.open(link, '_blank', 'noopener') },
    p ? img(p, '', hot && !i ? '(max-width:900px) 92vw, 640px' : '(max-width:600px) 92vw, 460px') : blank(), vid && !i && playTag(), !vid && !p && link && isFb(link) && playTag('Xem bài viết'), i === view.length - 1 && pics.length > view.length && el('span', { class: 'count' }, pics.length + ' ảnh'));
  return el('article', { class: 'ev' + (hot ? ' hot' : '') }, el('div', { class: 'shots' + (view.length > 1 ? ' multi' : '') }, (view.length ? view : [null]).map(shot)),
    el('div', {}, r.ketqua && el('span', { class: 'prize' }, r.ketqua), el('h3', {}, r.tensukien), el('time', {}, sayDate(t)), r.mota && el('p', {}, r.mota), link && el('a', { class: 'src', href: link, target: '_blank', rel: 'noopener' }, isFb(link) ? 'Xem trên Facebook' : 'Đọc bài viết')));
}
let field = '';
function rProjects() {
  const P = rows('DuAn').filter(r => r.tenduan), F = [...new Set(P.flatMap(r => r.linhvuc.split(/\s*,\s*/)).filter(Boolean))];
  if (field && !F.includes(field)) field = '';
  $('#chips').replaceChildren(...['', ...F].map(f => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(f === field), onclick: () => { field = f; rProjects(); } }, f || 'Tất cả')));
  const list = P.filter(r => !field || r.linhvuc.split(/\s*,\s*/).includes(field)).sort((a, b) => isHot(b) - isHot(a) || (+b.nam || 0) - (+a.nam || 0));
  const hot = list.filter(isHot), rest = list.filter(r => !isHot(r)), seq = [];
  // xen kẽ: một dự án lớn đi cùng một dự án nhỏ trên mỗi hàng
  hot.forEach((h, i) => { const s = rest.shift(); i % 2 && s ? seq.push(s, h) : seq.push(h, ...(s ? [s] : [])); }); seq.push(...rest);
  $('#projects').replaceChildren(...seq.map(r => {
    const link = safe(r.link), p = picturesOf(link, r.anh)[0], hot = isHot(r);
    return el(link ? 'a' : 'article', { class: 'pj' + (hot ? ' hot' : ''), href: link || null, target: link ? '_blank' : null, rel: link ? 'noopener' : null },
      el('div', { class: 'im' }, p ? img(p, '', hot ? '(max-width:900px) 92vw, 520px' : '(max-width:900px) 46vw, 400px') : blank()),
      el('div', { class: 'tx' }, el('span', { class: 'meta' }, [r.linhvuc, r.nam].filter(Boolean).join(', ')), el('h3', {}, r.tenduan), r.thanhtich && el('b', { class: 'won' }, r.thanhtich), r.mota && el('p', {}, r.mota)));
  }));
}
function rGallery() {
  const G = [], items = [];
  for (const r of rows('HinhAnh')) {
    const u = safe(r.linkanhvideohoacbaiviet || r.link); if (!u) continue; const vid = isVid(u), p = picturesOf(u, r.anhbia)[0], cap = r.chuthich;
    items.push(vid || (!p && frameOf(u)) ? { frame: frameOf(u) || [u, ''], cap, link: u } : { src: p || u, cap, link: isImg(u) || driveId(u) || !/^http/.test(u) ? '' : u });
    const i = items.length - 1, c = { lon: ' lon', rong: ' rong', cao: ' cao' }[norm(r.co)] || '';
    G.push(el('button', { class: 'tile' + c, type: 'button', 'aria-label': (vid ? 'Xem video: ' : 'Xem ảnh: ') + (cap || ''), onclick: () => openLb(items, i) }, p ? img(p, '', c === ' lon' || c === ' rong' ? '(max-width:900px) 100vw, 50vw' : '(max-width:900px) 50vw, 25vw') : blank(), vid && playTag('Video'), cap && el('span', { class: 'cap' }, cap)));
  }
  $('#gallery').replaceChildren(...G);
}
function rPartners() {
  $('#partners').replaceChildren(...rows('DoiTac').filter(r => r.logo || r.tendonvi).map(r => { const w = safe(r.website), im = r.logo ? el('img', { src: direct(r.logo), alt: r.tendonvi, loading: 'lazy', referrerpolicy: 'no-referrer' }) : el('strong', {}, r.tendonvi); return el('li', {}, w ? el('a', { href: w, target: '_blank', rel: 'noopener' }, im) : im); }));
}
function rCriteria() { $('#criteria').replaceChildren(...rows('TieuChi').map(r => el('article', { class: 'w3' }, el('span', { class: 't1', 'aria-hidden': 'true' }, r.chulon), el('span', { class: 't2', 'aria-hidden': 'true' }, r.chudoc), el('h3', {}, r.tieuchi), el('p', {}, r.giaithich)))); }
function rForm() {
  const T = [...new Set(rows('NhanSu').filter(r => norm(r.vitri).includes('truongnhom')).map(r => r.nhom).filter(Boolean)), 'Chưa chọn được'];
  const was = $$('#picks input:checked').map(i => i.value);
  $('#picks').replaceChildren(...T.map(t => el('label', {}, el('input', { type: 'checkbox', name: 'team', value: t, checked: was.includes(t) }), el('span', {}, t))));
  const v = src.forms?.dangky?.xem; $('#gform').hidden = !v; if (v) $('#gform').href = v;
}
function rFaq() {
  const Q = rows('HoiDap').filter(r => r.cauhoi);
  if (!$('#log').children.length) $('#log').append(el('p', {}, cfg('chat_chao', 'Chào bạn! Bạn muốn hỏi gì về T&A Lab?')));
  $('#qs').replaceChildren(...Q.map(r => el('button', { type: 'button', onclick: e => { $('#log').append(el('p', { class: 'me' }, r.cauhoi), el('p', {}, r.traloi)); e.currentTarget.remove(); const b = $('#p-main'); b.scrollTo({ top: $('#log').offsetHeight - 120, behavior: 'smooth' }); } }, r.cauhoi)));
}

/* ---------- nhạc nền ---------- */
const audio = new Audio(); audio.preload = 'none'; let tracks = [], ti = 0, armed = false;
const mBtn = $('#music');
function rMusic() {
  const was = tracks[ti]?.linknhac; tracks = rows('Nhac').filter(r => r.linknhac); if (was) ti = Math.max(0, tracks.findIndex(t => t.linknhac === was));
  mBtn.hidden = !tracks.length || norm(cfg('nhac_nen', 'Bật')) === 'tat'; audio.volume = Math.min(1, Math.max(0, (+cfg('nhac_am_luong', '35') || 35) / 100));
  $('#credits').textContent = tracks.length ? 'Nhạc nền: ' + tracks.map(t => [t.tenbai, t.tacgia].filter(Boolean).join(', ')).join('; ') + '. ' + (tracks[0].giayphep || '') : '';
}
function mark(on) { mBtn.classList.toggle('on', on); mBtn.setAttribute('aria-pressed', on); mBtn.setAttribute('aria-label', on ? 'Tắt nhạc nền' : 'Bật nhạc nền'); mBtn.title = on && tracks[ti] ? 'Đang phát: ' + tracks[ti].tenbai : 'Nhạc nền'; }
function play() { if (!tracks.length) return Promise.resolve(false); const u = new URL(safe(tracks[ti].linknhac), location.href).href; if (audio.src !== u) audio.src = u; return audio.play().then(() => (disarm(), true), () => false); }
audio.addEventListener('playing', () => mark(true)); audio.addEventListener('pause', () => mark(false));
audio.addEventListener('ended', () => { ti = (ti + 1) % tracks.length; play(); });
audio.addEventListener('error', () => { if (tracks.length > 1 && ti < tracks.length - 1) { ti++; play(); } else mark(false); });
const first = e => { if (e.target.closest?.('#music')) return; play(); };
function arm() { if (armed) return; armed = true; ['pointerup', 'keydown', 'touchend'].forEach(t => addEventListener(t, first, { passive: true })); }
function disarm() { armed = false; ['pointerup', 'keydown', 'touchend'].forEach(t => removeEventListener(t, first)); }
mBtn.onclick = () => { if (audio.paused) { store.set('lab-nhac', 'bat'); play(); } else { store.set('lab-nhac', 'tat'); disarm(); audio.pause(); } };
function autoMusic() { if (mBtn.hidden || store.get('lab-nhac') === 'tat') return; play().then(ok => { if (!ok) arm(); }); }
document.addEventListener('visibilitychange', () => { if (document.hidden && !audio.paused) { audio.pause(); audio.dataset.bg = '1'; } else if (!document.hidden && audio.dataset.bg) { delete audio.dataset.bg; play(); } });

/* ---------- công tắc đèn ---------- */
const den = $('#den');
function setTheme(t, save) { root.dataset.theme = t; den.setAttribute('aria-checked', t === 'dark'); $('meta[name=theme-color]').content = t === 'dark' ? '#0B1C44' : '#FFC90C'; if (save) store.set('lab-den', t); mapTheme(); }
den.onclick = () => {
  const t = root.dataset.theme === 'dark' ? 'light' : 'dark', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (!document.startViewTransition || calm) return setTheme(t, true);
  const b = den.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(() => setTheme(t, true)).ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 620, easing: 'cubic-bezier(.3,.7,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
};

/* ---------- bản đồ ---------- */
const coord = () => { const m = cfg('toa_do', '10.953022, 106.801869').match(/-?\d+(?:\.\d+)?/g) || []; return m.length > 1 ? [+m[0], +m[1]] : [10.953022, 106.801869]; };
const ML = 'https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/5.6.1/'; let map, mapOn = false;
const styleUrl = () => 'https://tiles.openfreemap.org/styles/' + (root.dataset.theme === 'dark' ? 'fiord' : 'liberty');
function mapFrame() { const [a, b] = coord(); $('#map').replaceChildren(el('iframe', { title: 'Bản đồ đến T&A Lab', loading: 'lazy', src: `https://www.google.com/maps?q=${a},${b}&z=17&hl=vi&output=embed` })); }
function loadMap() {
  if (mapOn) return; mapOn = true;
  document.head.append(el('link', { rel: 'stylesheet', href: ML + 'maplibre-gl.min.css' }));
  const s = el('script', { src: ML + 'maplibre-gl.min.js', crossorigin: 'anonymous' }); s.onerror = mapFrame;
  s.onload = () => { try {
    const [la, ln] = coord(), wide = innerWidth > 760;
    map = new maplibregl.Map({ container: 'map', style: styleUrl(), center: [ln, la], zoom: 16.2, pitch: 48, bearing: -18, cooperativeGestures: true, attributionControl: false, locale: { 'CooperativeGesturesHandler.WindowsHelpText': 'Giữ Ctrl và cuộn để phóng to bản đồ', 'CooperativeGesturesHandler.MacHelpText': 'Giữ ⌘ và cuộn để phóng to bản đồ', 'CooperativeGesturesHandler.MobileHelpText': 'Dùng hai ngón tay để di chuyển bản đồ' } });
    if (wide) map.setPadding({ left: Math.min(520, innerWidth * .38), top: 40, bottom: 0, right: 0 }); else map.setPadding({ bottom: 70, top: 50, left: 0, right: 0 });
    map.addControl(new maplibregl.AttributionControl({ compact: !wide }), wide ? 'bottom-right' : 'top-left');
    map.once('load', () => { if (!wide) $('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'); });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    new maplibregl.Marker({ element: el('div', { class: 'pinm', title: 'T&A Lab' }, el('i', { class: 'mk head' })), anchor: 'bottom', offset: [0, -9] }).setLngLat([ln, la]).addTo(map);
  } catch { mapFrame(); } };
  document.head.append(s);
}
function mapTheme() { if (map) map.setStyle(styleUrl()); }

/* ---------- gửi form về Google Form ---------- */
async function send(form, data) {
  const f = src.forms?.[form]; if (!f?.gui) throw new Error('chua-cau-hinh');
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(data)) { const id = f.o[k]; if (!id) continue; for (const x of [].concat(v)) { if (!x) continue; if (f.luachon?.[k] && !f.luachon[k].includes(x)) { body.append(id, '__other_option__'); body.set(id + '.other_option_response', [body.get(id + '.other_option_response'), x].filter(Boolean).join(', ')); } else body.append(id, x); } }
  await fetch(f.gui, { method: 'POST', mode: 'no-cors', body });
}
const born = Date.now(), bot = f => f.website.value || Date.now() - born < 2500;
function fail(box, msg, field) { box.textContent = msg; box.hidden = false; if (field) { field.classList.add('bad'); field.focus(); field.addEventListener('input', () => field.classList.remove('bad'), { once: true }); } }
$('#join-form').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, err = $('#join-err'), b = $('button[type=submit]', f); err.hidden = true; $$('.bad', f).forEach(n => n.classList.remove('bad'));
  const v = n => f.elements[n].value.trim(), team = $$('input[name=team]:checked', f).map(i => i.value);
  if (v('name').length < 2) return fail(err, 'Bạn chưa điền họ và tên.', f.elements.name);
  if (v('phone').replace(/\D/g, '').length < 9) return fail(err, 'Số điện thoại cần ít nhất 9 chữ số.', f.elements.phone);
  if (v('email') && !/^\S+@\S+\.\S+$/.test(v('email'))) return fail(err, 'Email chưa đúng dạng, ví dụ ten@gmail.com.', f.elements.email);
  if (!v('class')) return fail(err, 'Bạn chưa điền lớp, khoa hoặc trường.', f.elements.class);
  if (!team.length) return fail(err, 'Bạn chọn ít nhất một nhóm, hoặc chọn "Chưa chọn được".');
  if (bot(f)) return;
  b.disabled = true; b.textContent = 'Đang gửi';
  try { await send('dangky', { name: v('name'), phone: v('phone'), email: v('email'), class: v('class'), team, why: v('why') }); f.hidden = true; const d = $('#join-done'); d.hidden = false; d.focus(); f.reset(); }
  catch { fail(err, 'Chưa gửi được. Bạn kiểm tra mạng rồi bấm gửi lại, hoặc nhắn Zalo ' + cfg('dien_thoai', '094 673 41 11') + '.'); }
  b.disabled = false; b.textContent = 'Gửi đăng ký';
});
$('#fb-form').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, err = $('#fb-err'), b = $('button[type=submit]', f), m = f.elements.msg.value.trim(); err.hidden = true;
  if (m.length < 6) return fail(err, 'Bạn viết thêm vài chữ để Lab hiểu cần sửa gì.', f.elements.msg);
  if (bot(f)) return;
  b.disabled = true; b.textContent = 'Đang gửi';
  try { await send('phanhoi', { kind: f.elements.kind.value, msg: m, info: `${innerWidth}x${innerHeight}, ${root.dataset.theme === 'dark' ? 'ban đêm' : 'ban ngày'}, ${matchMedia('(pointer:coarse)').matches ? 'cảm ứng' : 'chuột'}` }); f.reset(); view(false); $('#log').append(el('p', {}, 'Đã nhận phản hồi của bạn. Cảm ơn bạn đã giúp trang tốt hơn.')); }
  catch { fail(err, 'Chưa gửi được. Bạn kiểm tra mạng rồi bấm gửi lại.'); }
  b.disabled = false; b.textContent = 'Gửi phản hồi';
});

/* ---------- bong bóng chat, menu ---------- */
const chat = $('#chat'), panel = $('#panel'), bubble = $('#bubble');
function view(fb) { $('#p-main').hidden = fb; $('#fb-form').hidden = !fb; $('#p-back').hidden = !fb; $('#p-title').textContent = fb ? 'Phản hồi' : 'T&A Lab'; if (fb) $('#fb-msg').focus({ preventScroll: true }); }
function toggle(o) { panel.hidden = !o; chat.classList.toggle('open', o); bubble.setAttribute('aria-expanded', o); bubble.setAttribute('aria-label', o ? 'Đóng hộp trò chuyện' : 'Mở hộp trò chuyện'); if (!o) view(false); }
bubble.onclick = () => toggle(panel.hidden); $('#open-fb').onclick = () => view(true); $('#p-back').onclick = () => view(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden && !lb.open) { toggle(false); bubble.focus(); } });
const nav = $('#nav'), burger = $('#burger'), menu = o => { nav.classList.toggle('show', o); burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Đóng menu' : 'Mở menu'); $('use', burger).setAttribute('href', o ? '#i-x' : '#i-menu'); };
burger.onclick = () => menu(!nav.classList.contains('show')); nav.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
$('#more-events').onclick = () => { allYears = true; rEvents(); };

/* ---------- theo dõi cuộn ---------- */
const top = $('#top'), ioTop = new IntersectionObserver(([e]) => top.classList.toggle('off', !e.isIntersecting), { rootMargin: '-68px 0px 0px 0px' }); ioTop.observe($('#dau-trang'));
const ioNav = new IntersectionObserver(es => es.forEach(e => { const a = $(`.nav a[href="#${e.target.id}"]:not(.btn)`); if (a) a.setAttribute('aria-current', e.isIntersecting); }), { rootMargin: '-45% 0px -50% 0px' }); $$('main section[id]').forEach(s => ioNav.observe(s));
const ioMap = new IntersectionObserver(([e]) => { if (e.isIntersecting) { ioMap.disconnect(); loadMap(); } }, { rootMargin: '500px 0px' }); ioMap.observe($('#lien-he'));
new ResizeObserver(() => wires()).observe($('#people'));
const eyes = $('#eyes'), rb = $('#robot');
if (matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) addEventListener('pointermove', e => { const b = rb.getBoundingClientRect(); if (b.bottom < 0) return; const dx = Math.max(-1, Math.min(1, (e.clientX - b.left - b.width * .52) / 500)), dy = Math.max(-1, Math.min(1, (e.clientY - b.top - b.height * .18) / 400)); eyes.style.transform = `translate(${dx * 26}px,${dy * 18}px)`; }, { passive: true });

/* ---------- khởi động ---------- */
const R = { CauHinh: [rConfig, rEvents, rMusic, rFaq], NhanSu: [rPeople, rForm], SuKien: [rEvents], DuAn: [rProjects], HinhAnh: [rGallery], DoiTac: [rPartners], TieuChi: [rCriteria], HoiDap: [rFaq], Nhac: [rMusic] };
const draw = names => new Set(names.flatMap(n => R[n] || [])).forEach(f => { try { f(); } catch (e) { console.error(e); } });
const json = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
async function live() {
  const S = src.sheet; if (!S?.goc) return; const ch = [];
  const one = async ([n, gid]) => { const r = await fetch(`${S.goc}?gid=${gid}&single=true&output=csv`); if (!r.ok) throw 0; const v = toRows(await r.text()); if (v?.length && JSON.stringify(v) !== JSON.stringify(tabs[n])) { tabs[n] = v; ch.push(n); } };
  const [first, ...rest] = Object.entries(S.tab || {}); if (!first) return;
  try { await one(first); } catch { return; } // sheet chưa xuất bản hoặc mất mạng: giữ nội dung đã lưu
  await Promise.all(rest.map(x => one(x).catch(() => {})));
  if (ch.length) draw(ch);
}
setTheme(root.dataset.theme);
Promise.all([json('data/site.json'), json('data/media.json').catch(() => ({})), json('data/nguon.json').catch(() => ({}))]).then(([s, m, n]) => {
  tabs = s.tabs || {}; media = m; src = n; draw(Object.keys(R)); autoMusic();
  if (location.hash.length > 1) { try { $(location.hash)?.scrollIntoView(); } catch {} }
  (window.requestIdleCallback || (f => setTimeout(f, 600)))(live);
}).catch(e => { console.error(e); draw(['CauHinh']); });
})();
