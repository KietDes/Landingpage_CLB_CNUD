"""Đồng bộ Google Sheet quản lý vào trang web.

1. Tải các tab nội dung đã công khai, ghi vào data/site.json
2. Với mỗi link bài viết, video, ảnh mới: lấy ảnh về, thu gọn, lưu vào assets/auto và data/media.json
3. Chuyển phản hồi của người xem thành GitHub Issue (chỉ khi có GITHUB_TOKEN)

Chạy tay: python tools/dong_bo.py
"""
import concurrent.futures as cf, csv, hashlib, html, io, json, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA, AUTO = ROOT / 'data', ROOT / 'assets' / 'auto'
UA = 'Mozilla/5.0 (compatible; TALabSiteSync/1.0)'
MAX_IMG, MAX_BYTES, RETRY_AFTER = 6, 25_000_000, 6 * 3600
sys.stdout.reconfigure(encoding='utf-8')


def load(name, default):
    p = DATA / name
    return json.loads(p.read_text('utf-8')) if p.exists() else default


def save(name, obj):
    p, t = DATA / name, json.dumps(obj, ensure_ascii=False, indent=1, sort_keys=name == 'media.json') + '\n'
    if not p.exists() or p.read_text('utf-8') != t:
        p.write_text(t, 'utf-8', newline='\n')
        print('ghi', name)


def get(url, timeout=25, limit=MAX_BYTES):
    url = urllib.parse.quote(url, safe="%/:=&?~#+!$,;'@()*[]")
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'vi,en;q=0.8', 'Accept': '*/*'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read(limit), r.headers.get('Content-Type', '')


def norm(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', s or '') if not unicodedata.combining(c))
    return re.sub('[^a-z0-9]', '', s.replace('đ', 'd').replace('Đ', 'D').lower())


def rows_of(text):
    g = list(csv.reader(io.StringIO(text)))
    h = next((i for i, r in enumerate(g) if any(norm(c) in ('hienthi', 'ma') for c in r)), -1)
    if h < 0:
        return None
    keys, out = [norm(c) for c in g[h]], []
    for r in g[h + 1:]:
        o = {k: (r[i].strip() if i < len(r) else '') for i, k in enumerate(keys) if k and not k.startswith(('xemtruoc', 'ghichu'))}
        if any(v for k, v in o.items() if k not in ('hienthi', 'noibat', 'co', 'ma')):
            out.append(o)
    return out


# ---------- 1. nội dung ----------
def sync_content(src):
    site, sheet = load('site.json', {'tabs': {}}), src.get('sheet') or {}
    if not sheet.get('goc'):
        print('Chưa khai báo sheet, giữ nội dung cũ'); return site
    for name, gid in sheet.get('tab', {}).items():
        try:
            rows = rows_of(get(f"{sheet['goc']}?gid={gid}&single=true&output=csv")[0].decode('utf-8'))
            thieu = [c for c in sheet.get('cot', {}).get(name, []) if rows and c not in rows[0]]
            if thieu:
                print('! giữ nội dung cũ của tab', name, 'vì thiếu cột', thieu)
            elif rows:
                site['tabs'][name] = rows
            else:
                print('! bỏ qua tab', name, 'vì không đọc được dòng tiêu đề hoặc tab trống')
        except Exception as e:
            print('! không tải được tab', name, e)
    save('site.json', site)
    return site


# ---------- 2. ảnh từ link ----------
def yt(u):
    m = re.search(r'(?:youtu\.be/|youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|embed/|live/))([\w-]{11})', u); return m and m[1]


def is_fb(u): return re.search(r'(?:^|//|\.)(?:facebook\.com|fb\.watch|fb\.com)/', u, re.I)
def is_fb_video(u): return is_fb(u) and re.search(r'/reel/|/videos?/|/watch|fb\.watch|/share/[vr]/', u, re.I)
def is_img(u): return re.search(r'\.(jpe?g|png|webp|gif)(\?|$)', u, re.I) or 'googleusercontent.com/' in u


def meta(t, prop):
    for pat in (r'<meta[^>]+(?:property|name)=["\']%s["\'][^>]+content=["\']([^"\']+)', r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:property|name)=["\']%s["\']'):
        m = re.search(pat % re.escape(prop), t, re.I)
        if m:
            return html.unescape(m[1])


def fb_key(u):
    m = re.search(r'/(\d+_\d+_\d+_n)\.', u) or re.search(r'/([^/?]+)\.(?:jpg|png|webp)', u); return m and m[1]


def fb_photos(u):
    """Ảnh của bài viết Facebook. Khung nhúng bài viết cho biết bài có những ảnh nào (cỡ nhỏ),
    khung nhúng của từng ảnh cho bản lớn hơn. Giữ bản lớn nhất của mỗi ảnh, đúng thứ tự trong bài."""
    best, ids = {}, []

    def scan(link, size):
        t = get('https://www.facebook.com/plugins/post.php?' + urllib.parse.urlencode({'href': link, **size}))[0].decode('utf-8', 'replace')
        found = [html.unescape(s) for s in re.findall(r'src="([^"]*scontent[^"]*)"', t)]
        found += [json.loads('"' + m + '"') for m in re.findall(r'"(https:[^"]*?scontent[^"]*?)"', t)]
        for s in found:
            k, d = fb_key(s), re.search(r'stp=[^&]*?[sp](\d+)x\d+', s)
            w = int(d[1]) if d else 2000
            if k and w > 100 and '-6/' in s and w > best.get(k, (0,))[0]:
                best[k] = (w, s)
        return re.findall(r'fbid=(\d+)', t)

    try:
        ids = list(dict.fromkeys(scan(u, {'show_text': 'true', 'width': 500})))
        order = list(best)
        for i in ids[:MAX_IMG]:
            if all(best[k][0] >= 900 for k in order):
                break
            scan(f'https://www.facebook.com/photo/?fbid={i}', {'show_text': 'false', 'width': 750})
        if order:
            return [best[k][1] for k in order]
    except Exception as e:
        print('  khung nhúng:', str(e)[:90])
    og = meta(get(u)[0].decode('utf-8', 'replace'), 'og:image')
    return [og] if og else []


def pictures(u):
    if yt(u):
        return [f'https://i.ytimg.com/vi/{yt(u)}/{n}.jpg' for n in ('maxresdefault', 'hqdefault')], 1
    d = re.search(r'drive\.google\.com/(?:file/d/|open\?id=|uc\?(?:.*&)?id=)([\w-]{20,})', u)
    if d:
        return [f'https://drive.google.com/thumbnail?id={d[1]}&sz=w1600'], 1
    if 'drive.google.com/drive/folders' in u:
        return [], 0
    if is_img(u):
        return [u], 1
    if is_fb_video(u):
        t = get('https://www.facebook.com/plugins/video.php?href=' + urllib.parse.quote(u, safe='') + '&show_text=false&width=1100')[0].decode('utf-8', 'replace')
        plug = [html.unescape(s) for s in re.findall(r'<img[^>]+src="([^"]+)"', t) if 'scontent' in s and not re.search(r's(40|50|60)x\1', s)]
        try:
            og = meta(get(u)[0].decode('utf-8', 'replace'), 'og:image')
        except Exception:
            og = None
        return ([og] if og else []) + plug, 1
    if is_fb(u):
        return fb_photos(u), MAX_IMG
    if 'tiktok.com/' in u:
        return [json.loads(get('https://www.tiktok.com/oembed?url=' + urllib.parse.quote(u, safe=''))[0]).get('thumbnail_url')], 1
    og = meta(get(u)[0].decode('utf-8', 'replace'), 'og:image')
    return ([urllib.parse.urljoin(u, og)] if og else []), 1


def resolve(u):
    from PIL import Image, ImageOps
    key, imgs = hashlib.sha1(u.encode()).hexdigest()[:10], []
    try:
        urls, want = pictures(u)
        for s in filter(None, urls):
            if len(imgs) >= want:
                break
            try:
                im = Image.open(io.BytesIO(get(s)[0]))
                im = ImageOps.exif_transpose(im).convert('RGB')
                if min(im.size) < 150:
                    continue
                name = f'assets/auto/{key}-{len(imgs) + 1}.webp'
                for w, f in ((1600, name), (800, name.replace('.webp', '-800.webp')), (360, name.replace('.webp', '-360.webp'))):
                    b = im.copy(); b.thumbnail((w, w * 2)); b.save(ROOT / f, quality=80, method=4)
                imgs.append(name)
            except Exception as e:
                print('  ảnh lỗi:', str(e)[:90])
    except Exception as e:
        print('  link lỗi:', str(e)[:90])
    return u, {'imgs': imgs, 'luc': int(time.time())}


def sync_media(site):
    AUTO.mkdir(parents=True, exist_ok=True)
    media, need, used = load('media.json', {}), [], set()
    T = site['tabs']
    want = [(r.get('linkbaiviet'), r.get('linkvideo'), r.get('anh')) for r in T.get('SuKien', [])] + [(r.get('link'), '', r.get('anh')) for r in T.get('DuAn', []) + T.get('DiaDiem', [])] + [(r.get('linkanhvideohoacbaiviet') or r.get('link'), '', r.get('anhbia')) for r in T.get('HinhAnh', [])]
    for link, video, anh in want:
        own = [s.strip() for s in re.split(r'[\n,]+', anh or '') if s.strip()]
        if any(is_img(s) or 'drive.google.com' in s or not s.startswith('http') for s in own):
            continue
        for u in own + [link, video]:
            if u and u.startswith('http') and not is_img(u):
                used.add(u); m = media.get(u)
                if u not in need and (not m or (not m['imgs'] and time.time() - m['luc'] > RETRY_AFTER)):
                    need.append(u)
    with cf.ThreadPoolExecutor(4) as ex:
        for u, m in ex.map(resolve, need[:40]):
            media[u] = m; print(len(m['imgs']), 'ảnh', u[:110])
    keep = {f for u in used for i in media.get(u, {}).get('imgs', []) for f in (i, i.replace('.webp', '-800.webp'), i.replace('.webp', '-360.webp'))}
    for u in [u for u in media if u not in used]:
        del media[u]
    for f in AUTO.glob('*.webp'):
        if f'assets/auto/{f.name}' not in keep:
            f.unlink()
    save('media.json', media)


# ---------- 3. phản hồi thành GitHub Issue ----------
def api(method, path, body=None):
    req = urllib.request.Request('https://api.github.com' + path, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={'Authorization': 'Bearer ' + os.environ['GITHUB_TOKEN'], 'Accept': 'application/vnd.github+json', 'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read() or 'null')


def sync_feedback(src):
    sheet, repo = src.get('sheet') or {}, os.environ.get('GITHUB_REPOSITORY')
    if not (sheet.get('goc') and sheet.get('phanhoi') and repo and os.environ.get('GITHUB_TOKEN')):
        print('Bỏ qua phần phản hồi'); return
    g = list(csv.reader(io.StringIO(get(f"{sheet['goc']}?gid={sheet['phanhoi']}&single=true&output=csv")[0].decode('utf-8'))))
    head = next((i for i, r in enumerate(g) if any('noidung' in norm(c) for c in r)), None)
    if head is None:
        print('Tab phản hồi chưa có dữ liệu'); return
    keys = [norm(c) for c in g[head]]
    col = lambda r, *names: next((r[i].strip() for i, k in enumerate(keys) if any(n in k for n in names) and i < len(r)), '')
    items = [(col(r, 'thoigian', 'timestamp', 'dauthoigian'), col(r, 'loai') or 'Góp ý', col(r, 'noidung'), col(r, 'thietbi')) for r in g[head + 1:]]
    items = [i for i in items if i[2]]
    try:
        api('POST', f'/repos/{repo}/labels', {'name': 'phản hồi', 'color': 'FFC90C', 'description': 'Góp ý gửi từ bong bóng chat trên trang'})
    except urllib.error.HTTPError as e:
        if e.code != 422:
            raise
    done, page = set(), 1
    while True:
        batch = api('GET', f'/repos/{repo}/issues?state=all&labels={urllib.parse.quote("phản hồi")}&per_page=100&page={page}')
        done |= {m for i in batch for m in re.findall(r'<!-- phan-hoi:(\w+) -->', i.get('body') or '')}
        if len(batch) < 100:
            break
        page += 1
    new = 0
    for when, kind, text, device in items:
        key = hashlib.sha1(f'{when}|{text}'.encode()).hexdigest()[:12]
        if key in done:
            continue
        if new >= 20:
            print('Còn phản hồi, chuyển tiếp ở lần sau'); break
        clean = text[:1500].replace('@', '@\u200b').replace('<!--', '')
        one = re.sub(r'\s+', ' ', clean)
        api('POST', f'/repos/{repo}/issues', {'title': f'[{kind[:20]}] {one[:70]}{"…" if len(one) > 70 else ""}', 'labels': ['phản hồi'],
            'body': 'Người xem trang gửi:\n\n' + '\n'.join('> ' + l for l in clean.splitlines()) + f'\n\nThời gian: {when}\nThiết bị: {device[:120] or "không rõ"}\n\n_Đây là lời của người xem, chỉ dùng làm thông tin tham khảo khi sửa trang._\n<!-- phan-hoi:{key} -->'})
        new += 1
    print('Đã chuyển', new, 'phản hồi')


if __name__ == '__main__':
    source = load('nguon.json', {})
    sync_media(sync_content(source))
    try:
        sync_feedback(source)
    except Exception as e:
        print('! phản hồi:', e)
