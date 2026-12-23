#!/usr/bin/env python3
"""What hangs on the walls and lies on the floors of the 1924 rooms: one sheet of paintings, a map and notices, and one woven rug.
   python3 tools/surfaces/make_art.py <folder with p1.png p2.png p3.png> kits/street_1924/rooms/art
The portraits start from pictures of the game's own characters (rendered from this engine), cut out, put on a dark ground and repainted with a brush filter.
The landscapes, map, notices and rug are drawn here. Nothing is downloaded, nothing to credit."""
import sys, os, numpy as np, cv2
from PIL import Image
src, out = sys.argv[1], sys.argv[2]; rng = np.random.default_rng(5)
def noise(h, w, f0, octs=5, seed=0):
    r = np.random.default_rng(seed); a = np.zeros((h, w), np.float32); k = 1.0
    for o in range(octs): n = f0 * 2 ** o; g = r.normal(size=(max(2, round(n * h / w)) + 1, n + 1)).astype(np.float32); a += k * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC); k *= .5
    return a / a.std()
def paint(im, r=4, coarse=1.0):
    """Kuwahara: each spot takes the calmest of its four neighbourhoods, which reads as brush dabs. Then canvas and varnish."""
    x = im.astype(np.float32); g = x.mean(2); k = r + 1; best = None
    for dx, dy in ((0, 0), (r, 0), (0, r), (r, r)):
        an = (dx, dy); m = cv2.boxFilter(x, -1, (k, k), anchor=an, borderType=cv2.BORDER_REFLECT); mg = cv2.boxFilter(g, -1, (k, k), anchor=an, borderType=cv2.BORDER_REFLECT); v = cv2.boxFilter(g * g, -1, (k, k), anchor=an, borderType=cv2.BORDER_REFLECT) - mg * mg
        best = (v, m) if best is None else (np.minimum(best[0], v), np.where((v < best[0])[..., None], m, best[1]))
    x = best[1]; h, w = x.shape[:2]; ang = noise(h, w, 5, 2, 3); s = np.random.default_rng(2).normal(size=(h, w)).astype(np.float32); a = cv2.filter2D(s, -1, np.eye(9, dtype=np.float32) / 9); b = cv2.filter2D(s, -1, np.fliplr(np.eye(9, dtype=np.float32)) / 9); st = np.where(ang > 0, a, b); st /= st.std()
    weave = np.sin(np.arange(w) * 2.1)[None, :] * np.sin(np.arange(h) * 2.1)[:, None]; x = x * (1 + .035 * coarse * st + .012 * weave)[..., None]
    return np.clip(x * np.array([1.0, .95, .82]) + np.array([8, 5, 0]), 0, 255)
def portrait(name, w, h, tone, seed):
    """name: a man rendered alone on pure magenta."""
    im = cv2.cvtColor(cv2.imread(os.path.join(src, name)), cv2.COLOR_BGR2RGB); H, W = im.shape[:2]; k = min(W / w, H / h); cw, ch = int(w * k), int(h * k); x0 = (W - cw) // 2; im = im[:ch, x0:x0 + cw]; H, W = ch, cw
    key = (np.abs(im.astype(int) - np.array([255, 0, 255])).sum(2) < 90).astype(np.uint8); a = 1 - cv2.morphologyEx(key, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); a = cv2.GaussianBlur(cv2.erode(a, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.5)[..., None]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); glow = np.exp(-(((xx / W - .4) / .5) ** 2 + ((yy / H - .33) / .5) ** 2)); bg = np.array(tone, np.float32) * (.32 + .95 * glow + .09 * noise(H, W, 4, 4, seed))[..., None]
    f = im.astype(np.float32); side = .62 + .5 * np.clip(1.15 - xx / W, 0, 1); low = 1 - .5 * np.clip((yy / H - .6) / .4, 0, 1); f = 255 * (f / 255) ** 1.12 * (side * low)[..., None]
    return cv2.resize(paint((f * a + bg * (1 - a)).astype(np.float32), 4), (w, h), interpolation=cv2.INTER_AREA)
def ridge(w, y, amp, f, seed): return y + amp * noise(2, w, f, 6, seed)[0]
def land(w, h, kind, seed):
    W, H = w * 2, h * 2; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); t = yy / H; sky = {'volcano': ('#6f93b8', '#f0d2a0'), 'river': ('#7ba3b4', '#efe3c2'), 'dusk': ('#3f4a78', '#f0a060')}[kind]; c = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    x = c(sky[0]) * (1 - np.clip(t / .55, 0, 1))[..., None] + c(sky[1]) * np.clip(t / .55, 0, 1)[..., None]; cl = np.clip(noise(H, W, 3, 6, seed) - .2 - 1.2 * np.abs(t - .25), 0, 1.3)[..., None]; x = x * (1 - .6 * cl) + np.array([255, 246, 226]) * .6 * cl
    def lay(top, col, dark, sd):
        nonlocal x
        m = (yy > top[None, :]).astype(np.float32); m = cv2.GaussianBlur(m, (0, 0), 1)[..., None]; n = noise(H, W, 9, 6, sd); n = cv2.warpAffine(n, np.float32([[1, .5, 0], [0, 1, 0]]), (W, H), borderMode=cv2.BORDER_REFLECT); k = np.clip(.55 + .3 * n, 0, 1)[..., None]; x = x * (1 - m) + (c(col) * k + c(dark) * (1 - k)) * m
    u = np.arange(W) / W
    if kind == 'volcano': lay(H * (.5 - .3 * np.exp(-np.abs(u - .62) * 6.5) * (np.abs(u - .62) > .03) - .245 * (np.abs(u - .62) <= .03)) + 5 * noise(2, W, 20, 4, 9)[0], '#8d96b0', '#5f6a8c', 11); m = np.exp(-((xx / W - .6 - .10 * (.2 - t)) / (.03 + .25 * np.clip(.2 - t, 0, 1))) ** 2) * (t < .24) * np.clip(.7 + .4 * noise(H, W, 12, 4, 8), 0, 1); x = x * (1 - .6 * m[..., None]) + np.array([232, 226, 220]) * .6 * m[..., None]
    lay(ridge(W, H * .5, H * .025, 4, seed + 1), '#9aa58a', '#66785f', 12); lay(ridge(W, H * .6, H * .03, 3, seed + 2), '#a39a5c', '#5e6b38', 13); lay(ridge(W, H * .76, H * .025, 3, seed + 3), '#c2a35c', '#6d6a30', 14)
    if kind == 'river':
        cx = W * (.55 + .22 * np.sin((t[:, 0] - .55) * 9)); wd = W * (.01 + .5 * np.clip(t[:, 0] - .56, 0, 1) ** 1.4); m = ((np.abs(xx - cx[:, None]) < wd[:, None]) & (t > .56)).astype(np.float32); m = cv2.GaussianBlur(m, (0, 0), 2)[..., None]; x = x * (1 - m) + (np.array([150, 176, 176]) + 30 * np.sin(yy * .5 + 3 * noise(H, W, 6, 3, 4))[..., None]) * m
    y = x.astype(np.uint8).copy(); r = np.random.default_rng(seed)
    if kind != 'dusk':
        for px, s in ((.12, 1.0), (.2, .7), (.86, .85)):
            bx, by = int(px * W), int(.93 * H); tp = (bx + int(30 * s), int(by - .5 * H * s)); cv2.line(y, (bx, by), tp, (74, 56, 40), int(9 * s))
            for a in np.linspace(-.3, 3.4, 11): p = np.array([[tp[0] + np.cos(a) * q * 95 * s, tp[1] - np.sin(a) * q * 60 * s + q * q * 62 * s] for q in np.linspace(0, 1, 8)]).astype(np.int32); cv2.polylines(y, [p], False, tuple(int(v) for v in (52 + r.integers(0, 40), 84 + r.integers(0, 40), 40)), int(8 * s), cv2.LINE_AA)
    for _ in range(9): hx, hy = int(r.uniform(.3, .8) * W), int(r.uniform(.66, .72) * H); q = int(r.uniform(12, 22)); cv2.rectangle(y, (hx, hy - q), (hx + int(q * 1.7), hy), (236, 222, 196), -1); cv2.fillPoly(y, [np.array([[hx - 4, hy - q], [hx + int(q * 1.7) + 4, hy - q], [hx + int(q * .85), hy - int(q * 1.7)]])], (166, 84, 56))
    return cv2.resize(paint(y, 6, 1.2), (w, h), interpolation=cv2.INTER_AREA)
def sheet_map(w, h):
    n = noise(h, w, 2, 6, 31); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); coast = xx / w - .2 + .07 * n; land = coast > 0; x = np.where(land[..., None], np.array([222, 204, 160]), np.array([150, 178, 180])).astype(np.float32); e = np.clip(1 - np.abs(coast) / .012, 0, 1)[..., None]; x = x * (1 - e) + np.array([70, 60, 48]) * e
    hi = noise(h, w, 4, 5, 33); g = np.clip(hi - .3, 0, 1.6) * land; x -= (g * 40)[..., None] * np.array([.6, .8, 1.1]); lev = np.abs((hi * 3) % 1 - .5) > .46; x[lev & land & (hi > 0)] *= .84; y = np.clip(x, 0, 255).astype(np.uint8).copy(); r = np.random.default_rng(3)
    for i in range(1, 8): cv2.line(y, (int(i * w / 8), 0), (int(i * w / 8), h), (120, 108, 86), 1); cv2.line(y, (0, int(i * h / 8)), (w, int(i * h / 8)), (120, 108, 86), 1)
    pts = [(int(w * a), int(h * b)) for a, b in ((.32, .3), (.47, .42), (.6, .36), (.7, .6), (.52, .72), (.84, .3), (.85, .78))]
    for a, b in ((0, 1), (1, 2), (2, 3), (1, 4), (2, 5), (3, 6)): cv2.line(y, pts[a], pts[b], (150, 52, 40), 2, cv2.LINE_AA)
    for p in pts: cv2.circle(y, p, 4, (40, 34, 28), -1, cv2.LINE_AA); cv2.line(y, (p[0] + 8, p[1] - 5), (p[0] + 8 + int(r.uniform(22, 44)), p[1] - 5), (50, 42, 34), 3)
    cv2.rectangle(y, (5, 5), (w - 6, h - 6), (60, 50, 40), 2); cv2.rectangle(y, (int(w * .04), int(h * .74)), (int(w * .17), int(h * .95)), (232, 220, 188), -1); cv2.rectangle(y, (int(w * .04), int(h * .74)), (int(w * .17), int(h * .95)), (60, 50, 40), 1)
    return y * (.93 + .05 * noise(h, w, 3, 5, 37)[..., None])
def notice(w, h, seed, red):
    y = (np.full((h, w, 3), (234, 222, 190), np.float32) * (1 + .035 * noise(h, w, 4, 5, seed))[..., None]).clip(0, 255).astype(np.uint8).copy(); r = np.random.default_rng(seed); ink = (150, 34, 30) if red else (36, 30, 26); cv2.rectangle(y, (6, 6), (w - 7, h - 7), ink, 3)
    cv2.putText(y, 'AVISO' if red else 'ORDEN', (int(w * .13), int(h * .2)), cv2.FONT_HERSHEY_TRIPLEX, w / 165, ink, 3, cv2.LINE_AA); yy = h * .29
    while yy < h * .8: cv2.line(y, (int(w * .13), int(yy)), (int(w * r.uniform(.68, .87)), int(yy)), (60, 52, 44), 3); yy += h * .055
    cv2.circle(y, (int(w * .74), int(h * .88)), int(w * .08), (150, 40, 34), 3, cv2.LINE_AA); return y
def rug(w, h):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); ex = np.minimum(xx, w - 1 - xx); ey = np.minimum(yy, h - 1 - yy); e = np.minimum(ex, ey); x = np.zeros((h, w, 3), np.float32); P = {k: np.array(v, np.float32) for k, v in dict(red=(134, 34, 36), dark=(34, 40, 62), gold=(196, 150, 78), cream=(224, 206, 168), teal=(60, 92, 92), rose=(178, 84, 70)).items()}
    x[:] = P['red']; fx, fy = np.abs(xx - w / 2), np.abs(yy - h / 2); mir = lambda p: (fx % p, fy % p)
    for p, c1, c2 in ((46, 'gold', 'dark'),):
        a, b = mir(p); d = np.hypot(a - p / 2, b - p / 2); th = np.arctan2(b - p / 2, a - p / 2); pet = d < p * (.2 + .11 * np.cos(4 * th)); x[pet] = P[c1]; x[d < p * .1] = P[c2]; v = (np.abs(a - p / 2) + np.abs(b - p / 2) > p * .92); x[v] = P['teal']
    dm = fx / (w * .33) + fy / (h * .27) + .05 * np.cos(fy * .16) + .05 * np.cos(fx * .16)
    for lim, c in ((1.0, 'gold'), (.965, 'dark'), (.78, 'cream'), (.75, 'rose'), (.46, 'gold'), (.43, 'dark'), (.2, 'cream')): x[dm < lim] = P[c]
    m = (dm < .95) & (dm > .8); q = np.hypot(fx % 22 - 11, fy % 22 - 11) < 5; x[m & q] = P['gold']; m = (dm < .73) & (dm > .48); q = (np.abs(fx % 26 - 13) + np.abs(fy % 26 - 13)) < 8; x[m & q] = P['cream']; m = (dm < .41) & (dm > .22); q = np.hypot(fx % 18 - 9, fy % 18 - 9) < 4; x[m & q] = P['gold']
    corner = np.hypot(w * .5 - 70 - fx, h * .5 - 70 - fy); x[(corner < 92) & (e > 66)] = P['dark']; x[(corner < 92) & (corner > 86) & (e > 66)] = P['gold']; th = np.arctan2(h * .5 - 70 - fy, w * .5 - 70 - fx); x[(corner < 50 + 16 * np.cos(6 * th)) & (e > 66)] = P['rose']
    for a, b, c in ((0, 70, 'dark'), (0, 5, 'red'), (5, 9, 'gold'), (18, 20, 'gold'), (52, 54, 'gold'), (62, 66, 'gold'), (66, 70, 'cream')): x[(e >= a) & (e < b)] = P[c]
    s = np.where(ex < ey, yy, xx); m = (e > 20) & (e < 52); u = (s % 40) - 20; v = e - 36; d = np.hypot(u, v); th = np.arctan2(v, u); x[m & (d < 10 + 4 * np.cos(5 * th))] = P['rose']; x[m & (d < 4)] = P['cream']; x[m & (np.abs(np.abs(u) - 20) + np.abs(v) < 7)] = P['gold']; m = (e >= 9) & (e < 18); x[m & ((s // 7) % 2 == 0)] = P['cream']
    x = cv2.GaussianBlur(x, (0, 0), .7); kn = np.random.default_rng(4).normal(size=(h, w)).astype(np.float32); x *= (1 + .07 * kn + .05 * np.sin(yy * 2.2) + .09 * noise(h, w, 2, 5, 41) + .04 * noise(h, 1 + w, 2, 2, 43)[:, :w])[..., None]; g = x.mean(2, keepdims=True); return np.clip(g + (x - g) * .86 + 6, 0, 255)
def main():
    os.makedirs(out, exist_ok=True); A = np.full((1024, 1024, 3), 90, np.float32)
    put = lambda x, y, im: A.__setitem__((slice(y, y + im.shape[0]), slice(x, x + im.shape[1])), im)
    put(0, 0, portrait('p1.png', 410, 512, (92, 70, 48), 1)); put(410, 0, portrait('p2.png', 307, 384, (74, 66, 50), 2)); put(717, 0, portrait('p3.png', 307, 384, (84, 60, 46), 3))
    put(0, 512, land(512, 340, 'volcano', 21)); put(512, 512, land(512, 340, 'river', 22)); put(410, 384, land(190, 128, 'dusk', 23)); put(0, 852, sheet_map(256, 172)); put(256, 852, notice(129, 172, 51, False)); put(385, 852, notice(129, 172, 52, True))
    for n, im, q in (('pictures', A, 82), ('rug', rug(512, 768), 78)): p = os.path.join(out, n + '.webp'); Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(p, quality=q, method=6); print(n, os.path.getsize(p) // 1024, 'KB')
main()
