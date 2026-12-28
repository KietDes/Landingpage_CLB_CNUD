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

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const lines = s => String(s || '').split(/\n|\|/).map(x => x.trim()).filter(Boolean);
// kéo dải ngang bằng chuột (điện thoại vẫn vuốt như thường)
function drag(box) {
  let x = 0, from = 0, on = false, moved = false;
  box.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; on = true; moved = false; x = e.clientX; from = box.scrollLeft; });
  addEventListener('pointermove', e => { if (!on) return; const d = e.clientX - x; if (!moved && Math.abs(d) < 6) return; moved = true; box.classList.add('drag'); box.scrollLeft = from - d; }, { passive: true });
  addEventListener('pointerup', () => { if (!on) return; on = false; setTimeout(() => { box.classList.remove('drag'); moved = false; }, 30); });
  box.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  box.addEventListener('dragstart', e => e.preventDefault());
}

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
const local = s => /^assets\/(img|auto)\/.+\.webp$/.test(s) && !/-(360|520|800)\.webp$/.test(s);
function img(srcUrl, alt, sizes) {
  const n = el('img', { src: srcUrl, alt: alt || '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  if (local(srcUrl)) { n.srcset = [360, 800].map(w => srcUrl.replace('.webp', `-${w}.webp ${w}w`)).join(', ') + ', ' + srcUrl + ' 1600w'; n.sizes = sizes || '(max-width:700px) 92vw, 600px'; }
  n.addEventListener('error', () => { if (n.srcset) { n.removeAttribute('srcset'); n.src = srcUrl; } else n.replaceWith(blank()); });
  return n;
}
const blank = () => el('span', { class: 'blank' }, el('i', { class: 'mk head' }));
const playTag = t => el('span', { class: 'play' }, icon('play'), t || 'Xem video');

/* ---------- khung xem ảnh ---------- */
const lb = $('#lb'); let L = [], at = 0;
function show(i) {
  at = (i + L.length) % L.length; const it = L[at], st = $('#lb-stage'); st.replaceChildren();
  if (it.frame) { st.append(el('iframe', { src: it.frame[0], class: it.frame[1] || null, title: it.cap || 'Video', allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen; web-share', allowfullscreen: true })); quiet = true; audio.pause(); }
  else st.append(el('img', { src: it.src, alt: it.cap || '' }));
  $('#lb-cap').textContent = it.cap || ''; const a = $('#lb-link'); a.hidden = !it.link; if (it.link) a.href = it.link;
  $('#lb-p').hidden = $('#lb-n').hidden = L.length < 2;
}
function openLb(list, i = 0) { L = list; if (!L.length) return; if (!lb.open) lb.showModal(); show(i); }
lb.addEventListener('close', () => { $('#lb-stage').replaceChildren(); quiet = false; play(); });
lb.addEventListener('click', e => { if (e.target === lb || e.target.id === 'lb-stage') lb.close(); });
$('#lb-x').onclick = () => lb.close(); $('#lb-p').onclick = () => show(at - 1); $('#lb-n').onclick = () => show(at + 1);
lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });

/* ---------- các phần ---------- */
const zalo = () => 'https://zalo.me/' + cfg('zalo', '0946734111').replace(/^https?:\/\/zalo\.me\//, '').replace(/[^\w]/g, '');
const mapLink = () => { const [a, b] = coord(); return safe(cfg('link_ban_do')) || 'https://www.google.com/maps/dir/?api=1&destination=' + a + ',' + b; };
function rConfig() {
  $$('[data-cfg]').forEach(n => { const v = cfg(n.dataset.cfg); if (v && n.textContent !== v) n.textContent = v; });
  $$('[data-cfg-img]').forEach(n => { const v = cfg(n.dataset.cfgImg); if (v && n.getAttribute('src') !== v) { const m = img(direct(v), n.alt, '(max-width:900px) 92vw, 60vw'); m.dataset.cfgImg = n.dataset.cfgImg; n.replaceWith(m); } });
  $$('[data-zalo]').forEach(n => { n.href = zalo(); });
  $('#direct').href = mapLink();
  const li = (ic, node) => el('li', {}, icon(ic), node), tel = cfg('dien_thoai', '094 673 41 11'), fb = safe(cfg('facebook', 'https://www.facebook.com/lhub304'));
  $('#zalo-so').textContent = tel;
  const call = 'tel:' + tel.replace(/[^\d+]/g, ''), mail = cfg('email'), out = { target: '_blank', rel: 'noopener' };
  $('#f-contact').replaceChildren(...[
    li('pin', el('a', { href: mapLink(), ...out }, cfg('dia_chi'))),
    li('phone', el('a', { href: call }, tel)),
    mail && li('mail', el('a', { href: 'mailto:' + mail }, mail))].filter(Boolean));
  const go = (ic, text, href, name, x = {}) => el('li', {}, el('a', { class: 'btn soft', href, title: name, 'aria-label': text + (name === text ? '' : ', ' + name), ...x }, icon(ic), text));
  $('#contact').replaceChildren(...[
    go('phone', 'Gọi điện', call, tel),
    go('chat', 'Nhắn Zalo', zalo(), tel, out),
    mail && go('mail', 'Gửi email', 'mailto:' + mail, mail),
    fb && go('fb', 'Facebook', fb, cfg('facebook_ten', 'facebook.com/lhub304'), out)].filter(Boolean));
  rAwards(); rChannels(); $('#nam').textContent = Math.max(2026, new Date().getFullYear());
}
/* kênh: mỗi ô nhận một link, hoặc nhiều dòng dạng "Tên kênh https://..." */
const CH = [['kenh_youtube', 'yt', 'YouTube'], ['kenh_instagram', 'ig', 'Instagram'], ['kenh_facebook', 'fb', 'Facebook'], ['kenh_tiktok', 'tt', 'TikTok']];
function rChannels() {
  const all = CH.flatMap(([k, ic, name]) => lines(cfg(k)).map(s => { const u = (s.match(/https?:\/\/\S+/) || (/^[\w-]+(\.[\w-]+)+\/\S*$/.test(s) ? ['https://' + s] : []))[0]; return u && { u: safe(u), ic, name: s.replace(/https?:\/\/\S+/, '').replace(/[\s:,-]+$/, '').trim() || name }; }).filter(Boolean));
  $('#channels').hidden = !all.length;
  $('#channel-list').replaceChildren(...all.map(c => el('li', {}, el('a', { class: 'ch-' + c.ic, href: c.u, target: '_blank', rel: 'noopener' }, icon(c.ic), c.name))));
  const seen = new Set(); $('#f-social').replaceChildren(...all.filter(c => !seen.has(c.ic) && seen.add(c.ic)).map(c => el('li', {}, el('a', { href: c.u, target: '_blank', rel: 'noopener', 'aria-label': c.name }, icon(c.ic)))));
}
/* thành tích đổi sau mỗi 2 giây */
let awAt = 0, awKey = '';
function rAwards() {
  const A = lines(cfg('dong_thanh_tich')), k = A.join('|'); if (!A.length || k === awKey) return; awKey = k; awAt = 0;
  $('#awards').replaceChildren(...A.map((t, i) => el('li', { class: i ? null : 'on' }, t)));
}
setInterval(() => {
  const L = $$('#awards li'); if (L.length < 2 || document.hidden || $('#proof').matches(':hover') || scrollY > innerHeight) return;
  L.forEach(n => n.classList.remove('out')); L[awAt].classList.replace('on', 'out'); awAt = (awAt + 1) % L.length; L[awAt].classList.add('on');
}, 2000);
const iconFor = t => { t = norm(t); return /iot|nhung/.test(t) ? 'iot' : /3d/.test(t) ? '3d' : /robot|^ai/.test(t) ? 'robot' : /laptrinh|phanmem|web/.test(t) ? 'code' : /truyenthong|media/.test(t) ? 'cam' : /trainghiem/.test(t) ? 'cup' : /phanvan|chuaro/.test(t) ? 'chat' : 'team'; };
function rPeople() {
  const box = $('#people'), P = rows('NhanSu'), lvl = r => { const v = norm(r.vitri); return v.includes('covan') || v.includes('donghanh') ? 0 : v.includes('truongnhom') ? 3 : v.includes('pho') ? 2 : 1; };
  $('#advisor').replaceChildren(...P.filter(r => !lvl(r)).map(r => el('div', { class: 'advisor' }, safe(r.anh) ? el('img', { class: 'ava', src: direct(r.anh), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : el('span', { class: 'ico' }, icon('team')), el('p', { class: 'role' }, r.vitri), el('h3', {}, r.hovaten), r.nhiemvu && el('p', {}, r.nhiemvu))));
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
const sayDate = t => t.d ? `${t.d} tháng ${t.m}` : t.m ? `Tháng ${t.m}` : 'Trong năm';
let namXem = null; // năm đang xem ở phần Sự kiện, mỗi lần chỉ một năm
const arrows = (box, name) => {
  const go = d => box.scrollBy({ left: d * Math.max(260, box.clientWidth * .7), behavior: calm() ? 'auto' : 'smooth' });
  const b = [['left', -1, 'Xem sự kiện mới hơn'], ['right', 1, 'Xem sự kiện cũ hơn']].map(([ic, d, t]) => el('button', { class: 'ib line', type: 'button', 'aria-label': t + ' trong năm ' + name, onclick: () => go(d) }, icon(ic)));
  const sync = () => { const m = box.scrollWidth - box.clientWidth; b[0].disabled = box.scrollLeft < 8; b[1].disabled = box.scrollLeft > m - 8; b[0].parentNode && (b[0].parentNode.hidden = m < 12); };
  box.addEventListener('scroll', sync, { passive: true }); new ResizeObserver(sync).observe(box);
  return el('div', { class: 'arrows' }, b);
};
function rEvents() {
  const E = rows('SuKien').map(r => ({ r, t: dateOf(r.ngay) })).filter(e => e.r.tensukien && e.t.y).sort((a, b) => b.t.y - a.t.y || b.t.m - a.t.m || b.t.d - a.t.d);
  const years = [...new Set(E.map(e => e.t.y))]; if (!years.includes(namXem)) namXem = years[0];
  const recent = years.filter(y => y > years[0] - 3), old = years.filter(y => y <= years[0] - 3);
  const row = y => {
    const list = E.filter(e => e.t.y === y), box = el('ol', { class: 'strip', tabindex: '0', 'aria-label': 'Sự kiện năm ' + y }, list.map(eventCard)); drag(box);
    return el('section', { class: 'yr', id: 'nam-' + y, 'aria-label': 'Năm ' + y }, el('div', { class: 'wrap yr-head' }, el('h3', { class: 'y' }, y), el('span', { class: 'n' }, list.length + ' sự kiện'), arrows(box, y)), box);
  };
  const chip = y => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(y === namXem), 'data-y': y, onclick: () => { if (y === namXem) return; namXem = y; rEvents(); $(`#years [data-y="${y}"]`)?.focus({ preventScroll: true }); } }, y);
  $('#years').replaceChildren(...[[ '3 năm gần nhất', recent], ['Các năm trước', old]].filter(g => g[1].length).map(([t, L]) => el('div', { role: 'group', 'aria-label': t }, el('span', {}, t), L.map(chip))));
  $('#events').replaceChildren(...(years.length ? [row(namXem)] : []));
}
function eventCard({ r, t }) {
  const link = safe(r.linkbaiviet), vid = safe(r.linkvideo) || (isVid(link) ? link : ''), pics = picturesOf([link, vid], r.anh), hot = isHot(r), cap = r.tensukien;
  const items = pics.map(p => ({ src: p, cap, link })); if (vid) items.unshift({ frame: frameOf(vid) || [vid, ''], cap, link }); else if (!pics.length && link && frameOf(link)) items.push({ frame: frameOf(link), cap, link });
  const p = pics[0], post = !vid && !p && link && isFb(link);
  return el('li', { class: 'ev' + (hot ? ' hot' : '') }, el('time', {}, el('i'), el('b', {}, sayDate(t))),
    el('button', { class: 'shot', type: 'button', 'aria-label': (vid ? 'Xem video: ' : 'Xem ảnh: ') + cap, onclick: () => items.length ? openLb(items) : link && window.open(link, '_blank', 'noopener') },
      p ? img(p, '', hot ? '(max-width:700px) 78vw, 456px' : '(max-width:700px) 78vw, 304px') : blank(), vid && playTag(), post && playTag('Xem bài viết'), pics.length > 1 && el('span', { class: 'count' }, pics.length + ' ảnh')),
    el('div', { class: 'tx' }, r.ketqua && el('span', { class: 'prize' }, r.ketqua), el('h3', {}, r.tensukien), r.mota && el('p', {}, r.mota), link && el('a', { class: 'src', href: link, target: '_blank', rel: 'noopener' }, isFb(link) ? 'Xem trên Facebook' : 'Đọc bài viết')));
}
let field = '', allPj = false;
const keep = q => { const b = $(q), c = b.querySelector('[aria-pressed=true]'); if (!c) return; c.focus({ preventScroll: true }); const x = c.getBoundingClientRect(), y = b.getBoundingClientRect(); if (x.left < y.left + 16 || x.right > y.right - 40) b.scrollLeft += x.left - y.left - 40; };
function rProjects() {
  const P = rows('DuAn').filter(r => r.tenduan), F = [...new Set(P.flatMap(r => (r.linhvuc || '').split(/\s*,\s*/)).filter(Boolean))];
  if (field && !F.includes(field)) field = '';
  $('#chips').replaceChildren(...['', ...F].map(f => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(f === field), onclick: () => { field = f; rProjects(); keep('#chips'); } }, f || 'Tất cả')));
  const list = P.filter(r => !field || (r.linhvuc || '').split(/\s*,\s*/).includes(field)).sort((a, b) => isHot(b) - isHot(a) || (+b.nam || 0) - (+a.nam || 0));
  const big = field ? [] : list.filter(isHot).slice(0, 6), rest = list.filter(r => !big.includes(r)), few = matchMedia('(max-width:600px)').matches ? 4 : 6, some = allPj || field ? rest : rest.slice(0, few);
  const card = hot => r => {
    const link = safe(r.link), p = picturesOf(link, r.anh)[0];
    return el(link ? 'a' : 'article', { class: 'pj', href: link || null, target: link ? '_blank' : null, rel: link ? 'noopener' : null },
      el('div', { class: 'im' }, p ? img(p, '', hot ? '(max-width:1000px) 92vw, 580px' : '112px') : blank()),
      el('div', { class: 'tx' }, el('span', { class: 'meta' }, [r.linhvuc, r.nam].filter(Boolean).join(', ')), el('h3', {}, r.tenduan), r.thanhtich && el('b', { class: 'won' }, r.thanhtich), r.mota && el('p', {}, r.mota)));
  };
  $('#projects').replaceChildren(...big.map(card(true))); $('#projects').hidden = !big.length; $('#projects-more').replaceChildren(...some.map(card(false)));
  const b = $('#more-projects'); b.hidden = some.length === rest.length; b.textContent = 'Xem tất cả ' + list.length + ' dự án'; b.onclick = () => { allPj = true; rProjects(); $('#projects-more').children[few]?.focus?.(); };
}
/* hình ảnh: chọn bộ, ảnh lớn tự đổi, bấm ảnh nhỏ để xem */
let album = '', shotAt = 0, shots = [];
function rGallery() {
  const all = rows('HinhAnh').map(r => {
    const u = safe(r.linkanhvideohoacbaiviet || r.link); if (!u) return null; const vid = isVid(u), p = picturesOf(u, r.anhbia)[0], cap = r.chuthich;
    return { p, vid, al: r.album || 'Khác', cap, item: vid || (!p && frameOf(u)) ? { frame: frameOf(u) || [u, ''], cap, link: u } : { src: p || u, cap, link: isImg(u) || driveId(u) || !/^http/.test(u) ? '' : u } };
  }).filter(Boolean), names = [...new Set(all.map(s => s.al))];
  if (!names.includes(album)) { album = names[0]; shotAt = 0; }
  $('#albums').replaceChildren(...names.map(n => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(n === album), onclick: () => { album = n; shotAt = 0; rGallery(); keep('#albums'); } }, n)));
  shots = all.filter(s => s.al === album);
  $('#thumbs').replaceChildren(...shots.map((s, i) => el('button', { class: 'th', type: 'button', 'aria-label': (s.vid ? 'Video: ' : 'Ảnh: ') + (s.cap || i + 1), onclick: () => { rest = Date.now(); showShot(i); } }, s.p ? img(s.p, '', '160px') : blank(), s.vid && icon('play'))));
  $('#thumbs').scrollTo(0, 0); showShot(Math.min(shotAt, shots.length - 1));
}
function showShot(i) {
  const s = shots[i], st = $('#stage'); if (!s) return; shotAt = i;
  const old = $('img,.blank', st), n = s.p ? img(s.p, '', '(max-width:900px) 92vw, 760px') : blank(); if (galSeen) n.removeAttribute?.('loading'); // chưa cuộn tới thì chưa tải ảnh lớn
  $$('.cap,.play', st).forEach(x => x.remove()); st.append(n, ...[s.vid && playTag(), s.cap && el('span', { class: 'cap' }, s.cap)].filter(Boolean));
  if (old) setTimeout(() => old.remove(), 650); $$('img,.blank', st).slice(0, -2).forEach(x => x.remove());
  st.setAttribute('aria-label', (s.vid ? 'Xem video: ' : 'Xem ảnh lớn: ') + (s.cap || '')); st.onclick = () => openLb(shots.map(x => x.item), i);
  const box = $('#thumbs'); [...box.children].forEach((b, k) => b.setAttribute('aria-current', k === i));
  const b = box.children[i]; if (b) { if (b.offsetTop + b.offsetHeight > box.scrollTop + box.clientHeight + box.offsetTop || b.offsetTop < box.scrollTop + box.offsetTop) box.scrollTop = b.offsetTop - box.offsetTop - 8; if (box.scrollWidth > box.clientWidth + 4) box.scrollTo({ left: b.offsetLeft - box.offsetLeft - box.clientWidth / 2 + b.offsetWidth / 2, behavior: calm() ? 'auto' : 'smooth' }); }
}
let rest = 0, galSeen = false;
setInterval(() => { if (!galSeen || document.hidden || calm() || lb.open || shots.length < 2 || Date.now() - rest < 9000 || $('.album').matches(':hover') || $('.album').contains(document.activeElement)) return; showShot((shotAt + 1) % shots.length); }, 4500);

/* những nơi đã đến quay: bản đồ tự thu phóng theo các điểm trong sheet */
let VN = null, spots = [], spotAt = 0, win = null;
const toXY = (la, ln) => [(ln - 100) * 97.8, (24 - la) * 100];
async function rPlaces() {
  spots = rows('DiaDiem').map(r => { const m = String(r.toado || '').match(/-?\d+(?:[.,]\d+)?/g) || [], a = m.map(x => +x.replace(',', '.')); return { name: r.tendiadiem, note: r.mota, pic: picturesOf(safe(r.link), r.anh), link: safe(r.link), xy: a.length > 1 && a[0] > 5 && a[0] < 24.5 && a[1] > 100 && a[1] < 118 ? toXY(a[0], a[1]) : null }; }).filter(s => s.name);
  $('#noi-da-quay').hidden = !spots.length; if (!spots.length) return;
  spotAt = Math.max(0, spots.findIndex(s => s.pic.length));
  $('#spots').replaceChildren(...spots.map((s, i) => el('li', {}, el('button', { type: 'button', onclick: () => pickSpot(i), onmouseenter: () => mark2(i), onmouseleave: () => mark2(spotAt) }, s.name))));
  pickSpot(spotAt); if (!VN) try { VN = await json('data/ban-do.json'); } catch { return; } drawVN();
}
const mark2 = i => $$('#vn .pin').forEach(p => p.classList.toggle('on', +p.dataset.i === i));
function pickSpot(i) {
  spotAt = i; const s = spots[i], f = $('#spot-pic'); $$('#spots button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); mark2(i);
  f.hidden = !s.pic.length && !s.note; f.replaceChildren(...[s.pic.length ? el('button', { type: 'button', 'aria-label': 'Xem ảnh ở ' + s.name, onclick: () => openLb(s.pic.map(p => ({ src: p, cap: [s.name, s.note].filter(Boolean).join(': '), link: s.link }))) }, img(s.pic[0], '', '210px')) : null, el('figcaption', {}, el('b', {}, s.name), s.note)].filter(Boolean)); f.classList.toggle('no', !s.pic.length);
}
const svg = (t, a, ...k) => { const n = document.createElementNS('http://www.w3.org/2000/svg', t); for (const [x, v] of Object.entries(a)) n.setAttribute(x, v); n.append(...k); return n; };
function drawVN() {
  const box = $('#vn'), W = box.clientWidth, H = box.clientHeight, on = spots.filter(s => s.xy); if (!VN || !W || !on.length) return;
  const xs = on.map(s => s.xy[0]), ys = on.map(s => s.xy[1]); let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const small = W < 520, pad = Math.max(60, (y1 - y0) * .1); x0 -= pad * 1.1; x1 += pad * (small ? 1.6 : 2.4); y0 -= pad; y1 += pad;
  const k = Math.max((x1 - x0) / W, (y1 - y0) / H), w = W * k, h = H * k; x0 -= (w - (x1 - x0)) * (small ? .5 : .3); y0 -= (h - (y1 - y0)) / 2;
  const main = svg('svg', { class: 'big', viewBox: `${x0} ${y0} ${w} ${h}`, 'aria-hidden': 'true' }, svg('path', { class: 'lang', d: VN.lang }), svg('path', { class: 'dat', d: VN.vn }));
  const used = on.map(s => [(s.xy[0] - x0) / k, (s.xy[1] - y0) / k]).map(([x, y]) => [x - 10, y - 10, x + 10, y + 10]), cross = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const pins = on.map((s, n) => {
    const x = (s.xy[0] - x0) / k, y = (s.xy[1] - y0) / k, i = spots.indexOf(s), b = el('button', { class: 'pin', type: 'button', 'data-i': i, tabindex: '-1', style: `left:${x}px;top:${y}px`, onclick: () => pickSpot(i), onmouseenter: () => mark2(i), onmouseleave: () => mark2(spotAt) }, el('i'), el('span', {}, s.name)); return { b, x, y, n };
  });
  const ins = svg('svg', { viewBox: '180 40 1390 1660', 'aria-hidden': 'true' }, svg('path', { class: 'dat', d: VN.vn }));
  for (const [t, la, ln, dy] of [['Hoàng Sa', 16.4, 112, -70], ['Trường Sa', 9.8, 113.9, 190]]) { const [X, Y] = toXY(la, ln); [[0, 0], [38, 22], [-34, 30], [16, 58], [60, -18], [-20, -24]].forEach(([a, c]) => ins.append(svg('circle', { class: 'dao', cx: X + a, cy: Y + c, r: 9 }))); ins.append(svg('text', { x: X, y: Y + dy, 'text-anchor': 'middle' }, t)); }
  ins.append(svg('rect', { class: 'khung', x: x0, y: y0, width: w, height: h, rx: 12 }));
  box.replaceChildren(main, el('div', { class: 'inset' }, ins), ...pins.map(p => p.b));
  const R0 = $('.inset', box).getBoundingClientRect(), B0 = box.getBoundingClientRect(); used.push([R0.left - B0.left, R0.top - B0.top, R0.right - B0.left, R0.bottom - B0.top]);
  for (const p of pins) { const sw = $('span', p.b).offsetWidth, sh = 22, opt = { r: [p.x + 14, p.y - 11, p.x + 14 + sw, p.y + 11], l: [p.x - 14 - sw, p.y - 11, p.x - 14, p.y + 11], t: [p.x - sw / 2, p.y - 34, p.x + sw / 2, p.y - 12], b: [p.x - sw / 2, p.y + 11, p.x + sw / 2, p.y + 33] };
    const cost = o => used.reduce((a, u, q) => a + (q === p.n ? 0 : cross(o, u)), 0) + (o[0] < 2 || o[2] > W - 2 ? 4000 : 0) + (o[1] < 0 || o[3] > H ? 4000 : 0); let best = 'r', c = Infinity; for (const d in opt) { const v = cost(opt[d]) + (d === 'r' ? 0 : d === 'l' ? 1 : 3); if (v < c) { c = v; best = d; } } if (best !== 'r') p.b.classList.add(best); if (c > 40) p.b.classList.add('hush'); /* chật quá thì chỉ hiện tên khi chọn */ else used.push(opt[best]); }
  mark2(spotAt);
}

/* đối tác: tự chuyển sau 3 giây, quay vòng, vuốt hoặc kéo được */
const belt = $('#partners'); let beltW = 0, beltHold = 0; drag(belt);
function rPartners() {
  const D = rows('DoiTac').filter(r => r.logo || r.tendonvi);
  const tile = (r, clone) => { const w = safe(r.website), im = r.logo ? el('img', { src: direct(r.logo), alt: clone ? '' : r.tendonvi, referrerpolicy: 'no-referrer', decoding: 'async' }) : el('strong', {}, r.tendonvi); if (r.logo) im.addEventListener('error', () => im.replaceWith(el('strong', {}, r.tendonvi))); return el('li', { 'aria-hidden': clone ? 'true' : null, title: r.tendonvi }, w ? el('a', { href: w, target: '_blank', rel: 'noopener', tabindex: clone ? '-1' : null }, im) : im); };
  belt.replaceChildren(...D.map(r => tile(r))); const one = belt.scrollWidth, gap = 14, per = belt.children[0]?.offsetWidth + gap || 200; beltW = per * D.length;
  const copies = D.length > 2 ? Math.ceil(belt.clientWidth / beltW) + 1 : 0; for (let i = 0; i < copies; i++) belt.append(...D.map(r => tile(r, true))); if (!copies) beltW = 0; belt.scrollLeft = 0; belt.classList.toggle('still', !copies && one <= belt.clientWidth);
}
function beltGo(d) {
  if (!beltW) return belt.scrollBy({ left: d * 220, behavior: 'smooth' }); const per = belt.children[0].offsetWidth + 14;
  if (d > 0 && belt.scrollLeft >= beltW - 2) belt.scrollLeft -= beltW; if (d < 0 && belt.scrollLeft < per) belt.scrollLeft += beltW;
  const at = Math.round(belt.scrollLeft / per);
  if (!calm()) return belt.scrollTo({ left: (at + d) * per, behavior: 'smooth' });
  const n = Math.max(1, Math.floor((belt.clientWidth + 14) / per)); /* máy tắt chuyển động: mờ dần rồi đổi cả hàng */
  belt.animate({ opacity: [1, 0] }, 180).finished.then(() => { let x = (at + d * n) * per; if (x < 0) x += beltW; if (x >= beltW) x -= beltW; belt.scrollLeft = x; belt.animate({ opacity: [0, 1] }, 260); }, () => { });
}
['pointerdown', 'touchstart', 'wheel', 'touchend'].forEach(t => belt.addEventListener(t, () => { beltHold = Date.now(); if (t === 'touchstart' && beltW && belt.scrollLeft < 40) belt.scrollLeft += beltW; }, { passive: true }));
belt.addEventListener('scroll', () => { if (beltW && belt.scrollLeft >= belt.scrollWidth - belt.clientWidth - 2) belt.scrollLeft -= beltW; }, { passive: true });
$('#pt-prev').onclick = () => { beltHold = Date.now(); beltGo(-1); }; $('#pt-next').onclick = () => { beltHold = Date.now(); beltGo(1); };
let beltSeen = false; setInterval(() => { if (!beltSeen || !beltW || document.hidden || lb.open || belt.matches(':hover') || belt.contains(document.activeElement) || Date.now() - beltHold < 3000) return; beltGo(1); }, 3000);
function rCriteria() { $('#criteria').replaceChildren(...rows('TieuChi').map(r => el('article', { class: 'w3' }, el('p', { class: 't', 'aria-hidden': 'true' }, String(r.chulon || '').replace(/\s*\n\s*/g, ' '), el('i', {}, r.chudoc)), el('h3', {}, r.tieuchi), el('p', {}, r.giaithich)))); }
let pickAt; const KHAC = 'Mục đích khác';
function countPicks() {
  $$('#picks button.field').forEach(x => { const n = $$('#picks .want').filter(w => w.dataset.g === x.dataset.g).flatMap(w => $$('input:checked', w)).length, b = $('b', x); b.hidden = !n; b.textContent = n; });
  const all = $$('#picks input:checked').map(i => i.value); $('#picked').textContent = all.length ? 'Đã chọn: ' + all.join(', ') : 'Chưa chọn việc nào';
}
$('#picks').addEventListener('change', countPicks); $('#join-form').addEventListener('reset', () => setTimeout(countPicks));
function rForm() {
  let G = rows('GoiY').filter(r => r.goiy); if (!G.length) G = rows('NhanSu').filter(r => norm(r.vitri).includes('truongnhom') && r.nhom).map(r => ({ nhom: '', goiy: r.nhom }));
  const was = $$('#picks input:checked').map(i => i.value), names = [...new Set(G.map(r => r.nhom || ''))];
  const of = n => G.filter(r => (r.nhom || '') === n).flatMap(r => r.goiy.split(/\s*[;\n]\s*/)).filter(Boolean), box = t => el('input', { type: 'checkbox', name: 'team', value: t, checked: was.includes(t) });
  const many = names.filter(n => of(n).length > 1), tabbed = names.length > 1; if (!many.includes(pickAt)) pickAt = many[0];
  const open = n => { pickAt = n; $$('#picks .want').forEach(w => { w.hidden = w.dataset.g !== n; }); $$('#picks button.field').forEach(x => x.setAttribute('aria-expanded', x.dataset.g === n)); };
  /* mỗi nhóm một ô, bấm vào mới mở các việc của nhóm; nhóm chỉ có một việc thì ô đó là ô chọn luôn */
  $('#picks').replaceChildren(...[
    tabbed && el('div', { class: 'fields' }, names.map((n, i) => of(n).length > 1
      ? el('button', { type: 'button', class: 'field', 'data-g': n, 'aria-controls': 'want-' + i, onclick: () => open(n) }, icon(iconFor(n)), el('span', {}, n || 'Khác'), el('b', { hidden: true }))
      : el('label', { class: 'field' }, box(of(n)[0]), icon(iconFor(n)), el('span', {}, of(n)[0])))),
    ...names.filter(n => !tabbed || of(n).length > 1).map(n => el('div', { class: 'want', id: 'want-' + names.indexOf(n), 'data-g': n, role: 'group', 'aria-label': n || null }, el('div', { class: 'picks' }, of(n).map(t => el('label', {}, box(t), el('span', {}, t)))))),
    el('p', { class: 'picked', id: 'picked', 'aria-live': 'polite' })].filter(Boolean));
  if (tabbed) open(pickAt); countPicks();
  const had = $$('#purposes input:checked').map(i => i.value), md = lines(cfg('dang_ky_muc_dich', 'Học thêm kỹ năng|Làm dự án, nghiên cứu|Tham gia cuộc thi|Tham quan, giao lưu|Hợp tác với Lab')).filter(t => t !== KHAC);
  $('#purposes').replaceChildren(...[...md, KHAC].map(t => el('label', {}, el('input', { type: 'checkbox', name: 'mucdich', value: t, checked: had.includes(t) }), el('span', {}, t))));
  const v = src.forms?.dangky?.xem; if (v) $('#gform').href = v;
}
function rFaq() {
  const Q = rows('HoiDap').filter(r => r.cauhoi), was = $$('#qs details[open] summary').map(n => n.textContent);
  $('#qs').replaceChildren(...Q.map(r => { const d = el('details', { open: was.includes(r.cauhoi) }, el('summary', {}, r.cauhoi, icon('down')), el('p', {}, r.traloi)); d.addEventListener('toggle', () => { if (d.open) $$('#qs details').forEach(o => { if (o !== d) o.open = false; }); }); return d; }));
}

/* ---------- nhạc nền ---------- */
/* Trình duyệt chỉ cho phát tiếng sau khi người xem chạm vào trang: bị chặn thì chờ lần chạm đầu tiên rồi phát.
   Bấm tắt thì chỉ nhớ trong lần xem này, mở trang lần sau nhạc lại phát. */
const audio = new Audio(); audio.preload = 'none'; let tracks = [], ti = 0, armed = false, want = false, quiet = false, bad = 0;
const mBtn = $('#music'), TOUCH = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
let muted = false; try { muted = sessionStorage.getItem('lab-nhac') === 'tat'; localStorage.removeItem('lab-nhac'); } catch {}
function rMusic() {
  const was = tracks[ti]?.linknhac; tracks = rows('Nhac').filter(r => safe(r.linknhac)); if (was) ti = Math.max(0, tracks.findIndex(t => t.linknhac === was));
  mBtn.hidden = !tracks.length || norm(cfg('nhac_nen', 'Bật')) === 'tat'; const v = parseFloat(cfg('nhac_am_luong', '35')); audio.volume = Math.min(1, Math.max(0, (isNaN(v) ? 35 : v) / 100));
  if (mBtn.hidden) { want = false; disarm(); audio.pause(); } else if (!want && !muted) { want = true; play(); }
}
function mark(on) { mBtn.classList.toggle('on', on); mBtn.setAttribute('aria-pressed', on); mBtn.setAttribute('aria-label', on ? 'Tắt nhạc nền' : 'Bật nhạc nền'); mBtn.title = on && tracks[ti] ? 'Đang phát: ' + [tracks[ti].tenbai, tracks[ti].tacgia].filter(Boolean).join(', ') + (tracks[ti].giayphep ? '. ' + tracks[ti].giayphep : '') : 'Bật nhạc nền'; }
function play() {
  if (!want || quiet || document.hidden || !tracks.length) return;
  const u = new URL(safe(tracks[ti].linknhac), location.href).href; if (audio.src !== u || audio.error) audio.src = u;
  audio.play().catch(e => { if (e.name === 'NotAllowedError' && want) arm(); });
}
audio.addEventListener('play', () => { mark(true); disarm(); }); audio.addEventListener('pause', () => mark(false)); audio.addEventListener('playing', () => { bad = 0; });
audio.addEventListener('ended', () => { ti = (ti + 1) % tracks.length; play(); });
/* một bài lỗi thì sang bài kế; lỗi hết thì dừng, có mạng lại hoặc bấm nút thì thử lại */
audio.addEventListener('error', () => { if (++bad < tracks.length) { ti = (ti + 1) % tracks.length; play(); } else { bad = 0; audio.pause(); mark(false); } });
addEventListener('online', () => { if (audio.paused || audio.error) play(); });
const first = e => { if (!e.target.closest?.('#music')) play(); };
function arm() { if (armed) return; armed = true; TOUCH.forEach(t => addEventListener(t, first, { passive: true })); }
function disarm() { armed = false; TOUCH.forEach(t => removeEventListener(t, first)); }
mBtn.onclick = () => { want = !mBtn.classList.contains('on'); muted = !want; try { sessionStorage.setItem('lab-nhac', want ? 'bat' : 'tat'); } catch {} if (want) play(); else { disarm(); audio.pause(); mark(false); } };
document.addEventListener('visibilitychange', () => { if (document.hidden) audio.pause(); else play(); });

/* ---------- công tắc đèn ---------- */
const den = $('#den');
function setTheme(t, save) { root.dataset.theme = t; den.setAttribute('aria-checked', t === 'dark'); $('meta[name=theme-color]').content = t === 'dark' ? '#0A1836' : '#DCE9FD'; if (save) store.set('lab-den', t); mapTheme(); }
den.onclick = () => {
  const t = root.dataset.theme === 'dark' ? 'light' : 'dark', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (!document.startViewTransition || calm) return setTheme(t, true);
  const b = den.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(() => setTheme(t, true)).ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 620, easing: 'cubic-bezier(.3,.7,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
};

/* ---------- bản đồ ---------- */
const coord = () => { const m = cfg('toa_do', '10.9530222, 106.8022549').match(/-?\d+(?:\.\d+)?/g) || []; return m.length > 1 ? [+m[0], +m[1]] : [10.9530222, 106.8022549]; };
const ML = 'https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/5.6.1/'; let map, mapOn = false;
const styleUrl = () => 'https://tiles.openfreemap.org/styles/' + (root.dataset.theme === 'dark' ? 'fiord' : 'liberty');
function mapFrame() { map = null; const [a, b] = coord(); $('#map').replaceChildren(el('iframe', { title: 'Bản đồ đến T&A Lab', loading: 'lazy', src: `https://www.google.com/maps?q=${a},${b}&z=17&hl=vi&output=embed` })); }
function loadMap() {
  if (mapOn) return; mapOn = true;
  document.head.append(el('link', { rel: 'stylesheet', href: ML + 'maplibre-gl.min.css' }));
  const s = el('script', { src: ML + 'maplibre-gl.min.js', crossorigin: 'anonymous' }); s.onerror = mapFrame;
  s.onload = () => { try {
    const [la, ln] = coord(), wide = innerWidth > 760;
    map = new maplibregl.Map({ container: 'map', style: styleUrl(), center: [ln, la], zoom: 16.2, pitch: 48, bearing: -18, cooperativeGestures: true, attributionControl: false, locale: { 'CooperativeGesturesHandler.WindowsHelpText': 'Giữ Ctrl và cuộn để phóng to bản đồ', 'CooperativeGesturesHandler.MacHelpText': 'Giữ ⌘ và cuộn để phóng to bản đồ', 'CooperativeGesturesHandler.MobileHelpText': 'Dùng hai ngón tay để di chuyển bản đồ' } });
    if (wide) map.setPadding({ left: Math.min(520, innerWidth * .38), top: 40, bottom: 0, right: 0 }); else map.setPadding({ bottom: 70, top: 50, left: 0, right: 0 });
    let drawn = false; map.once('styledata', () => { drawn = true; }); map.on('error', () => { if (!drawn) mapFrame(); });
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
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000);
  try { await fetch(f.gui, { method: 'POST', mode: 'no-cors', body, signal: stop.signal }); } finally { clearTimeout(t); }
}
const bot = f => f.elements.lab_trong.value; // ô ẩn, người thật không thấy nên không điền
function fail(box, msg, field) { $$('.bad', box.closest('form')).forEach(n => n.classList.remove('bad')); box.textContent = msg; box.hidden = false; if (field) { field.classList.add('bad'); field.focus(); field.addEventListener('input', () => field.classList.remove('bad'), { once: true }); } }
/* đăng ký theo ba bước: xong bước nào mới mở bước kế, quay lại không mất chữ đã điền */
const jf = $('#join-form'), jErr = $('#join-err'), jNext = $('#j-next'), jv = n => jf.elements[n].value.trim(), tight = n => jv(n).replace(/[\s.-]/g, ''), jTeam = () => $$('input[name=team]:checked', jf).map(i => i.value);
const THU = 'Tham gia trải nghiệm', jKind = () => jf.elements.loai.value, isGroup = () => jKind() === THU && jf.elements.theo.value === 'Nhóm', isMember = () => !!jKind() && jKind() !== THU;
const jAims = () => $$('#purposes input:checked').map(i => i.value === KHAC ? jv('mucdichkhac') : i.value).filter(Boolean), other = () => $$('#purposes input:checked').some(i => i.value === KHAC);
/* chỉ hỏi phần cần cho lựa chọn đang chọn: nhóm thì hỏi đơn vị, thành viên mới hỏi căn cước và ngân hàng */
function fit() {
  $('#g-theo').hidden = jKind() !== THU; $('#g-donvi').hidden = !isGroup(); $('#g-class').hidden = $('#g-khoa').hidden = isGroup(); $('#g-rieng').hidden = !isMember();
  $('#l-name').textContent = isGroup() ? 'Họ và tên người đại diện' : 'Họ và tên'; $('#j-mdk').hidden = !other();
}
jf.addEventListener('change', e => { fit(); if (['loai', 'theo', 'mucdich'].includes(e.target.name)) { jErr.hidden = true; $$('.bad', jf).forEach(x => x.classList.remove('bad')); } if (e.target.value === KHAC && e.target.checked) $('#j-mdk').focus(); });
jf.addEventListener('reset', () => setTimeout(fit));
const jEl = n => { const x = jf.elements[n]; return x instanceof RadioNodeList ? x[0] : x; };
let step = 1, reach = 1;
const jCheck = {
  1: () => !jKind() ? ['Bạn chọn giúp Lab: tham gia trải nghiệm hay trở thành thành viên CLB.', 'loai']
    : jv('name').length < 2 ? ['Bạn chưa điền họ và tên.', 'name']
    : jv('phone').replace(/\D/g, '').length < 9 ? ['Số điện thoại cần ít nhất 9 chữ số.', 'phone']
    : isGroup() && !jv('donvi') ? ['Bạn chưa điền đơn vị của nhóm.', 'donvi']
    : !isGroup() && !jv('class') ? ['Bạn chưa điền lớp.', 'class']
    : !isGroup() && !jv('khoa') ? ['Bạn chưa điền khoa.', 'khoa']
    : jv('email') && !/^\S+@\S+\.\S+$/.test(jv('email')) ? ['Email chưa đúng dạng, ví dụ ten@gmail.com.', 'email'] : null,
  2: () => jTeam().length ? null : ['Bạn chọn ít nhất một việc bạn thích, hoặc chọn "Chưa rõ, muốn thử trước".'],
  3: () => other() && !jv('mucdichkhac') ? ['Bạn ghi thêm mục đích khác của mình.', 'mucdichkhac']
    : !jAims().length ? ['Bạn chọn ít nhất một mục đích đăng ký.', 'mucdich']
    : !isMember() ? null
    : tight('cccd') && !/^\d{12}$/.test(tight('cccd')) ? ['Số căn cước công dân cần đủ 12 chữ số.', 'cccd']
    : tight('stk') && !/^[a-z0-9]{4,20}$/i.test(tight('stk')) ? ['Số tài khoản chỉ gồm chữ và số, từ 4 đến 20 ký tự.', 'stk']
    : tight('stk') && !jv('nganhang') ? ['Bạn điền thêm tên ngân hàng của số tài khoản này.', 'nganhang']
    : jv('nganhang') && !tight('stk') ? ['Bạn điền thêm số tài khoản, hoặc để trống cả hai ô ngân hàng.', 'stk'] : null
};
function showStep(n, move = true) {
  step = n; reach = Math.max(reach, n); jErr.hidden = true; $$('.bad', jf).forEach(x => x.classList.remove('bad'));
  $$('.step', jf).forEach(s => { s.hidden = +s.dataset.step !== n; });
  $$('#steps button').forEach(b => { const k = +b.dataset.to; b.disabled = k > reach; b.classList.toggle('past', k < n); b[k === n ? 'setAttribute' : 'removeAttribute']('aria-current', 'step'); $('i', b).replaceChildren(k < n ? icon('check') : String(k)); });
  $('#j-back').hidden = n === 1; jNext.textContent = n === 3 ? 'Gửi đăng ký' : 'Tiếp tục';
  if (move) { $('#st-' + n).focus({ preventScroll: true }); toCard(jf); }
}
/* chỉ cuộn khi đầu thẻ đang nằm ngoài màn hình */
function toCard(c) { const y = c.getBoundingClientRect().top; if (y < 76 || y > innerHeight * .6) scrollTo({ top: scrollY + y - 88, behavior: calm() ? 'auto' : 'smooth' }); }
function goStep(n) { for (let k = Math.min(step, n); k < n; k++) { const bad = jCheck[k](); if (bad) { if (k !== step) showStep(k); fail(jErr, bad[0], jEl(bad[1])); return false; } } showStep(n); return true; }
$$('#steps button').forEach(b => { b.onclick = () => +b.dataset.to !== step && goStep(+b.dataset.to); });
$('#j-back').onclick = () => showStep(step - 1);
function cheer(name, phone, team, kind) {
  const d = $('#join-done'); jf.hidden = true; d.hidden = false;
  $('#done-t').textContent = 'Chúc mừng ' + name + '!'; $('#done-p').textContent = (kind === THU ? 'Đăng ký tham gia trải nghiệm' : 'Đăng ký thành viên CLB') + ' của bạn đã được gửi đến T&A Lab. Ban chủ nhiệm sẽ liên hệ với bạn qua số ' + phone + '.';
  $('#done-picks').replaceChildren(...team.map(t => el('li', {}, t)));
  $$('.bit', d).forEach(b => b.remove());
  const still = calm(), thin = innerWidth <= 600; /* máy tắt chuyển động thì giấy màu đứng yên quanh robot */
  for (let i = 0; i < (still ? 22 : 46); i++) {
    const b = el('i', { class: 'bit' + (still ? ' still' : ''), 'aria-hidden': 'true' }), r = Math.random;
    b.style.cssText = still ? `left:${r() * (thin ? 94 : 34)}%;top:${thin ? 'auto' : r() * 62 + '%'};bottom:${thin ? r() * 180 + 'px' : 'auto'};transform:rotate(${r() * 180}deg);background:var(--c${i % 4})` : `left:${r() * 100}%;--x:${r() * 120 - 60}px;--r:${r() * 900 - 450}deg;animation-delay:${r() * .7}s;animation-duration:${1.8 + r() * 1.4}s;background:var(--c${i % 4})`;
    if (!still) b.onanimationend = () => b.remove(); d.prepend(b);
  }
  d.focus({ preventScroll: true }); toCard(d);
}
$('#done-again').onclick = () => { $('#join-done').hidden = true; jf.hidden = false; reach = 1; showStep(1); };
jf.addEventListener('submit', async e => {
  e.preventDefault(); if (jNext.disabled) return; if (step < 3) return goStep(step + 1);
  const at = [1, 2, 3].find(k => jCheck[k]()); if (at) { const bad = jCheck[at](); if (at !== step) showStep(at); return fail(jErr, bad[0], jEl(bad[1])); }
  jErr.hidden = $('#j-alt').hidden = true; if (bot(jf)) return fail(jErr, 'Trình duyệt đã tự điền một ô ẩn. Bạn tải lại trang rồi gửi lại giúp Lab.');
  const team = jTeam(), name = jv('name'), phone = jv('phone'), kind = jKind(), group = isGroup(), member = isMember(); jNext.disabled = true; jNext.textContent = 'Đang gửi';
  try { await send('dangky', {
    loai: kind, theo: group ? 'Nhóm' : 'Cá nhân', donvi: group && jv('donvi'), name, phone, email: jv('email'), class: !group && jv('class'), khoa: !group && jv('khoa'), team, mucdich: jAims().join(', '), why: jv('why'),
    cccd: member && tight('cccd'), stk: member && tight('stk'), nganhang: member && jv('nganhang')
  }); jf.reset(); cheer(name, phone, team, kind); }
  catch { fail(jErr, 'Chưa gửi được. Bạn kiểm tra mạng rồi bấm gửi lại, hoặc nhắn Zalo ' + cfg('dien_thoai', '094 673 41 11') + '.'); $('#j-alt').hidden = !src.forms?.dangky?.xem; }
  jNext.disabled = false; jNext.textContent = 'Gửi đăng ký';
});
fit(); showStep(1, false);
$('#fb-form').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, err = $('#fb-err'), b = $('button[type=submit]', f), m = f.elements.msg.value.trim(); err.hidden = true;
  if (m.length < 6) return fail(err, 'Bạn viết thêm vài chữ để Lab hiểu cần sửa gì.', f.elements.msg);
  if (bot(f)) return fail(err, 'Bạn tải lại trang rồi gửi lại giúp Lab.');
  b.disabled = true; b.textContent = 'Đang gửi';
  try { await send('phanhoi', { kind: f.elements.kind.value, msg: m, info: `${innerWidth}x${innerHeight}, ${root.dataset.theme === 'dark' ? 'ban đêm' : 'ban ngày'}, ${matchMedia('(pointer:coarse)').matches ? 'cảm ứng' : 'chuột'}` }); f.reset(); view('done'); }
  catch { fail(err, 'Chưa gửi được. Bạn kiểm tra mạng rồi bấm gửi lại.'); }
  b.disabled = false; b.textContent = 'Gửi phản hồi';
});

/* ---------- bong bóng chat, menu ---------- */
const chat = $('#chat'), panel = $('#panel'), bubble = $('#bubble');
function view(v) {
  $('#p-main').hidden = !!v; $('#fb-form').hidden = v !== 'fb'; $('#fb-done').hidden = v !== 'done'; $('#p-back').hidden = !v; $('#p-logo').hidden = !!v; $('#p-title').textContent = v ? 'Phản hồi' : 'T&A Lab';
  if (v === 'done') $('#fb-done').focus({ preventScroll: true }); if (v === 'fb' && matchMedia('(hover:hover)').matches) $('#fb-msg').focus({ preventScroll: true });
}
function toggle(o) { panel.hidden = !o; chat.classList.toggle('open', o); bubble.setAttribute('aria-expanded', o); bubble.setAttribute('aria-label', o ? 'Đóng hộp hỏi Lab' : 'Hỏi Lab'); if (!o) view(''); }
bubble.onclick = () => toggle(panel.hidden); $('#p-x').onclick = () => { toggle(false); bubble.focus(); }; $('#open-fb').onclick = () => view('fb'); $('#p-back').onclick = $('#fb-again').onclick = () => view(''); $('#p-join').onclick = () => toggle(false);
document.addEventListener('pointerdown', e => { if (!panel.hidden && !chat.contains(e.target) && innerWidth > 600) toggle(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden && !lb.open) { toggle(false); bubble.focus(); } });
const nav = $('#nav'), burger = $('#burger'), menu = o => { nav.classList.toggle('show', o); burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Đóng menu' : 'Mở menu'); $('use', burger).setAttribute('href', o ? '#i-x' : '#i-menu'); };
burger.onclick = () => menu(!nav.classList.contains('show')); nav.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });

/* ---------- theo dõi cuộn ---------- */
const top = $('#top'), ioTop = new IntersectionObserver(([e]) => top.classList.toggle('off', !e.isIntersecting), { rootMargin: '-68px 0px 0px 0px' }); ioTop.observe($('#dau-trang'));
const ioNav = new IntersectionObserver(es => es.forEach(e => { const a = $(`.nav a[href="#${e.target.id}"]:not(.btn)`); if (a) a.setAttribute('aria-current', e.isIntersecting); }), { rootMargin: '-45% 0px -50% 0px' }); $$('main section[id]').forEach(s => ioNav.observe(s));
const ioMap = new IntersectionObserver(([e]) => { if (e.isIntersecting) { ioMap.disconnect(); loadMap(); } }, { rootMargin: '2200px 0px' }); ioMap.observe($('#lien-he')); $$('a[href="#lien-he"]').forEach(a => ['pointerenter', 'pointerdown', 'focus'].forEach(k => a.addEventListener(k, loadMap, { once: true })));
new ResizeObserver(() => wires()).observe($('#people'));
let vnW = 0; new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w !== vnW) { vnW = w; drawVN(); } }).observe($('#vn'));
let bW = innerWidth; addEventListener('resize', () => { if (innerWidth !== bW) { bW = innerWidth; rPartners(); } });
new IntersectionObserver(([e]) => { galSeen = e.isIntersecting; }, { threshold: .4 }).observe($('.album')); new IntersectionObserver(([e]) => { beltSeen = e.isIntersecting; }, { threshold: .3 }).observe(belt);
const eyes = $('#eyes'), rb = $('#robot');
if (matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) addEventListener('pointermove', e => { const b = rb.getBoundingClientRect(); if (b.bottom < 0) return; const dx = Math.max(-1, Math.min(1, (e.clientX - b.left - b.width * .48) / 500)), dy = Math.max(-1, Math.min(1, (e.clientY - b.top - b.height * .16) / 400)); eyes.style.transform = `translate(${dx * 26}px,${dy * 18}px)`; }, { passive: true });

/* ---------- khởi động ---------- */
const R = { CauHinh: [rConfig, rEvents, rMusic], NhanSu: [rPeople], SuKien: [rEvents], DuAn: [rProjects], HinhAnh: [rGallery], DiaDiem: [rPlaces], GoiY: [rForm], DoiTac: [rPartners], TieuChi: [rCriteria], HoiDap: [rFaq], Nhac: [rMusic] };
const draw = names => new Set(names.flatMap(n => R[n] || [])).forEach(f => { try { Promise.resolve(f()).catch(e => console.error(e)); } catch (e) { console.error(e); } });
/* mạng chập chờn thì thử lại hai lần */
const json = (u, k = 2) => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }).catch(e => { if (!k) throw e; return new Promise(r => setTimeout(r, 900)).then(() => json(u, k - 1)); });
async function live() {
  const S = src.sheet; if (!S?.goc) return; const ch = [];
  const one = async ([n, gid]) => { const r = await fetch(`${S.goc}?gid=${gid}&single=true&output=csv`); if (!r.ok) throw 0; const v = toRows(await r.text()); if (v?.length && (S.cot?.[n] || []).every(k => k in v[0]) && JSON.stringify(v) !== JSON.stringify(tabs[n])) { tabs[n] = v; ch.push(n); } };
  const [first, ...rest] = Object.entries(S.tab || {}); if (!first) return;
  try { await one(first); } catch { return; } // sheet chưa xuất bản hoặc mất mạng: giữ nội dung đã lưu
  await Promise.all(rest.map(x => one(x).catch(() => {})));
  if (ch.length) draw(ch);
}
setTheme(root.dataset.theme);
Promise.all([(window.duLieu || Promise.reject()).catch(() => json('data/site.json')).catch(() => ({})), json('data/media.json').catch(() => ({})), json('data/nguon.json').catch(() => ({}))]).then(([s, m, n]) => {
  tabs = s.tabs || {}; media = m; src = n; draw(Object.keys(R));
  if (location.hash.length > 1) { try { $(location.hash)?.scrollIntoView(); } catch {} }
  (window.requestIdleCallback || (f => setTimeout(f, 600)))(live, { timeout: 3000 });
}).catch(e => { console.error(e); draw(['CauHinh']); });
})();
