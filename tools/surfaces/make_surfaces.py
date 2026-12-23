#!/usr/bin/env python3
"""Indoor surfaces of the 1920s, drawn from nothing: floors, walls, panelling, ceilings. Every one tiles.
   python3 tools/surfaces/make_surfaces.py kits/street_1924/rooms/assets [name ...]
Each surface is a colour picture, a height field and a roughness; the normal map and the shading in the grooves come from the height.
Written: <name>_c.webp (colour, sRGB), <name>_n.webp (normal, OpenGL), <name>_r.webp (red: shading, green: roughness, blue: metal).
Deterministic (seeded). numpy, OpenCV and Pillow only."""
import sys, os, numpy as np, cv2
from PIL import Image
N = 1024
SIZES = dict(c=1024, n=512, r=512); QUALITY = dict(c=80, n=84, r=74)   # the colour is what the eye reads; this is 8 MB of video memory a surface instead of 12

def rng(s): return np.random.default_rng(s)
def noise(seed, lo, hi, ax=(1, 1), n=N):
    """Periodic noise, mean 0, sd 1, holding features between hi and lo cycles a tile; ax stretches it (0.05, 1): long in x."""
    f = np.fft.fft2(rng(seed).standard_normal((n, n))); k = np.fft.fftfreq(n) * n
    r = np.hypot(k[None, :] / ax[0], k[:, None] / ax[1]); f *= np.exp(-(r / hi) ** 2) * (1 - np.exp(-(r / max(lo, 1e-3)) ** 2)) / np.maximum(r, 1) ** 0.6; f[0, 0] = 0
    a = np.fft.ifft2(f).real; return ((a - a.mean()) / a.std()).astype(np.float32)
def grid(): y, x = np.mgrid[0:N, 0:N].astype(np.float32); return (x + .5) / N, (y + .5) / N
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t[..., None]
def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
def wrap_blur(a, s): p = int(s * 4) + 1; b = np.pad(a, p, mode='wrap'); return cv2.GaussianBlur(b, (0, 0), s)[p:-p, p:-p]

def grain(seed, along='x', rings=11):
    """Wood grain running along x (or y) for one board-sized picture: 0..1 dark lines, plus pores."""
    w = noise(seed, 0.5, 5, (.22, 1)); u, v = grid(); g = np.abs(np.mod((v * rings + w * .42), 1) * 2 - 1) ** 1.6
    fine = noise(seed + 1, 30, 260, (.03, 1)); pores = np.clip(noise(seed + 2, 60, 400, (.045, 1)) - 1.15, 0, 2)
    out = np.clip(.52 * g + .22 * (fine * .25 + .5) + .35 * pores, 0, 1.4)
    return out.T if along == 'y' else out
def wood_colour(g, tone, dark, light): return mix(mix(rgb(light), rgb(tone), np.clip(g * 1.7, 0, 1)), rgb(dark), np.clip(g - .55, 0, 1) * .85)

def boards(count, colours, seed, gap=.0016, joint=2, bow=.0009, shine=.33):
    """Boards along x, `count` across; joint: butt joints a board; colours: (light, tone, dark)."""
    u, v = grid(); r = rng(seed); col = np.zeros((N, N, 3), np.float32); hgt = np.zeros((N, N), np.float32); rough = np.zeros((N, N), np.float32); G = [grain(seed + 10 * i, rings=7 + 3 * i) for i in range(4)]
    for b in range(count):
        a, z = round(b * N / count), round((b + 1) * N / count); off = r.random()
        for j in range(joint):
            x0 = (off + j / joint) * N; idx = np.mod(np.arange(int(x0), int(x0) + N // joint), N); g = G[r.integers(4)]; sy, sx = r.integers(N), r.integers(N); p = g[np.mod(np.arange(a, z) + sy, N)][:, np.mod(np.arange(len(idx)) + sx, N)]
            t = r.normal(0, .075); c = wood_colour(p, colours[1], colours[2], colours[0]) * (1 + t) * np.array([1, 1 + r.normal(0, .012), 1 + r.normal(0, .025)])
            yy = (np.arange(a, z) + .5 - a) / (z - a); xx = (np.arange(len(idx)) + .5) / len(idx); ey = np.minimum(yy, 1 - yy) / count; ex = np.minimum(xx, 1 - xx) / joint; e = np.minimum(ey[:, None], ex[None, :])
            edge = smooth(0, gap * 1.6, e - gap * .5); crown = (1 - (2 * yy - 1) ** 2)[:, None] * bow * N; ix = np.ix_(np.arange(a, z), idx)
            col[ix] = c * (.22 + .78 * edge)[..., None]; hgt[ix] = edge * 2.6 + crown - p * .35 + r.normal(0, .25); rough[ix] = shine + p * .13 + (1 - edge) * .45 + r.normal(0, .02)
    wear = noise(seed + 77, .8, 7); return col * (1 + .035 * wear)[..., None], hgt, np.clip(rough + wear * .035, .12, 1)

def herringbone():
    # blocks 1 x 4 units laid in right angles: a tile of 8 x 8 units repeats
    U = 8; s = N // U; seed = 41; r = rng(seed); G = [grain(seed + 7 * i, rings=9 + 2 * i) for i in range(4)]
    col = np.zeros((N, N, 3), np.float32); hgt = np.zeros((N, N), np.float32); ro = np.zeros((N, N), np.float32)
    def lay(x, y, w, h, along):
        g = G[r.integers(4)] if along == 'x' else G[r.integers(4)].T; sy, sx = r.integers(N), r.integers(N); W, H = w * s, h * s
        p = g[np.mod(np.arange(H) + sy, N)][:, np.mod(np.arange(W) + sx, N)]; yy, xx = np.arange(H) + .5, np.arange(W) + .5; e = np.minimum(np.minimum(yy, H - yy)[:, None], np.minimum(xx, W - xx)[None, :]); edge = smooth(.5, 2.6, e)
        t = r.normal(0, .1); c = wood_colour(p, '#8a5a32', '#4a2b16', '#a87444') * (1 + t) * np.array([1, 1 + r.normal(0, .015), 1 + r.normal(0, .03)]); ix = np.ix_(np.mod(np.arange(H) + y * s, N), np.mod(np.arange(W) + x * s, N))
        col[ix] = c * (.25 + .75 * edge)[..., None]; hgt[ix] = edge * 2.4 - p * .3 + r.normal(0, .3); ro[ix] = .27 + p * .12 + (1 - edge) * .45 + r.normal(0, .025)
    for k in range(8):
        for m in range(2):
            lay(k + 4 * m * 1, k + 4 * m, 4, 1, 'x') if m == 0 else None
            lay(k, k + 1 + 0, 1, 4, 'y') if m == 0 else None
    # the pattern above covers half of the tile; the same moved by (4, -4) covers the rest
    for k in range(8): lay(k + 4, k - 0 + 0 - 0, 4, 1, 'x'); lay(k + 4, k + 1, 1, 4, 'y')
    w = noise(5, .8, 6); return col * (1 + .04 * w)[..., None], hgt, np.clip(ro + .04 * w, .12, 1)

def cement_tile(motif, count=4, seed=60, cols=('#e6dcc6', '#2e4f5e', '#a8482f', '#c99a3d')):
    """Hydraulic cement tiles, as laid all over Latin America: a flat inlaid pattern, matt, a hair of grout."""
    u, v = grid(); a, b = np.mod(u * count, 1), np.mod(v * count, 1); r = rng(seed); iy, ix = (v * count).astype(int), (u * count).astype(int); C = [rgb(c) for c in cols]
    x, y = np.abs(a - .5), np.abs(b - .5); e = np.minimum(.5 - x, .5 - y); aa = 1.6 * count / N
    def on(d): return smooth(-aa, aa, d)
    base = np.broadcast_to(C[0], (N, N, 3)).copy(); R = np.hypot(a - .5, b - .5); th = np.arctan2(b - .5, a - .5); corner = np.hypot(.5 - x, .5 - y)
    if motif == 'star':
        s8 = np.maximum(np.maximum(x, y), (x + y) * .7071); s8b = np.minimum(np.maximum(x, y), (x + y) * .7071)
        for d, c in ((.30 - np.minimum(np.maximum(x, y) * 1.0, (x + y) * .7071) * 1.0, 1), (.235 - s8b, 0), (.20 - s8b, 2), (.105 - R, 0), (.07 - R, 3)): base = mix(base, C[c], on(d))
        for d, c in ((.27 - corner, 1), (.235 - corner, 0), (.205 - corner, 3), (.12 - corner, 1)): base = mix(base, C[c], on(d))
    elif motif == 'petal':
        pet = .33 * np.abs(np.cos(2 * th)) ** .55 - R; inn = .22 * np.abs(np.cos(2 * th)) ** .7 - R; ring = .028 - np.abs(corner - .33)
        for d, c in ((ring, 1), (pet, 1), (inn, 0), (.05 - R, 2), (.13 - corner, 2), (.07 - corner, 0)): base = mix(base, C[c], on(d))
    elif motif == 'checker': base = np.where(((ix + iy) % 2 == 0)[..., None], C[0], C[1])
    j = r.normal(0, .035, (count, count))[iy, ix]; m = noise(seed + 1, 3, 90); w = noise(seed + 2, .8, 6); grout = smooth(.004, .011, e)
    col = base * (1 + j + .03 * m + .04 * w)[..., None]; col = mix(np.broadcast_to(rgb('#8d8474'), (N, N, 3)), col, grout)
    lip = r.normal(0, .35, (count, count))[iy, ix]; return col, grout * (1.6 + lip) + m * .07, np.clip(.42 + .05 * m + .07 * w + (1 - grout) * .4, .2, 1)

def terracotta(count=4, seed=80):
    u, v = grid(); r = rng(seed); iy, ix = (v * count).astype(int), (u * count).astype(int); wob = noise(seed + 5, 3, 14) * .0035; a, b = np.mod(u * count, 1) + wob * count, np.mod(v * count, 1) + noise(seed + 6, 3, 14) * .0035 * count
    e = np.minimum(np.minimum(a, 1 - a), np.minimum(b, 1 - b)); t = smooth(.018, .042, e); cl = noise(seed + 1, 2, 12); f = noise(seed + 2, 20, 200); j = r.normal(0, 1, (count, count))[iy, ix]; j2 = r.normal(0, 1, (count, count))[iy, ix]
    c = mix(np.broadcast_to(rgb('#a65f3c'), (N, N, 3)), rgb('#c98a5e'), np.clip(.45 + .09 * cl + .22 * j, 0, 1)); c = mix(c, rgb('#7d4630'), np.clip(.12 * f + .1 * j2 - .02, 0, .5)); col = mix(np.broadcast_to(rgb('#a39580'), (N, N, 3)) * (1 + .05 * f)[..., None], c, t)
    pit = np.clip(noise(seed + 9, 30, 160) - 2.0, 0, 1.5); return col * (1 - .25 * pit)[..., None], t * 3.0 + cl * .35 - pit * 2 + f * .1, np.clip(.62 + .05 * f + (1 - t) * .3 - .06 * cl, .3, 1)

def flagstone(seed=90):
    u, v = grid(); r = rng(seed); rows = 4; col = np.zeros((N, N, 3), np.float32); E = np.full((N, N), 1., np.float32); T = np.zeros((N, N), np.float32); L = np.zeros((N, N), np.float32); wb = noise(seed + 3, 3, 20) * .0016; vv = np.mod(v + wb, 1)
    for k in range(rows):
        inr = (vv * rows).astype(int) == k; cuts = np.sort((np.arange(3) + r.uniform(-.22, .22, 3)) / 3 + (k % 2) * .16); uu = np.mod(u + wb - cuts[0], 1); c = np.append(cuts - cuts[0], 1)
        for q in range(3): m = inr & (uu >= c[q]) & (uu < c[q + 1]); fy = np.mod(vv * rows, 1); E[m] = np.minimum(np.minimum(uu - c[q], c[q + 1] - uu), np.minimum(fy, 1 - fy) / rows)[m]; T[m] = r.normal(); L[m] = r.normal()
    t = smooth(.0015, .006, E); cl = noise(seed + 1, 2, 16); f = noise(seed + 2, 20, 260); c = mix(np.broadcast_to(rgb('#8b8578'), (N, N, 3)), rgb('#6f6a62'), np.clip(.5 + .25 * cl + .2 * T, 0, 1)); col = mix(np.broadcast_to(rgb('#4e4a42'), (N, N, 3)), c * (1 + .06 * f)[..., None], t)
    return col, t * 3.4 + L * .3 + cl * .6 + f * .22, np.clip(.68 + .06 * f - .05 * cl + (1 - t) * .2, .3, 1)

def plaster(seed=100, rough=.86):
    a, b, c = noise(seed, 1, 6), noise(seed + 1, 4, 40, (1, .7)), noise(seed + 2, 40, 330); tr = noise(seed + 3, 5, 60, (.25, 1)); col = np.ones((N, N, 3), np.float32) * .93 * (1 + .018 * a + .012 * b + .006 * c)[..., None]
    return col * np.array([1, .995, .985]), b * .35 + tr * .3 + c * .09, np.clip(rough + .03 * b - .03 * a, .4, 1)

def wallpaper(seed=110, reps=6):
    """Striped paper with a sprig up the wide stripe: white here, coloured by the room. The figure is satin, the ground matt."""
    u, v = grid(); a = np.mod(u * reps, 1) - .5; x = np.abs(a); q = v * reps * .5; y = np.mod(q, 1) - .5; aa = .012; f = np.zeros_like(u)
    def on(d): return smooth(-aa, aa, d)
    wide = on(.33 - x); f = np.maximum(f, on(.012 - np.abs(x - .36))); f = np.maximum(f, on(.02 - np.abs(x - .42)))
    def leaf(cx, cy, rx, ry, rot): X, Y = x - cx, y * 2 - cy; c, s = np.cos(rot), np.sin(rot); return on((1 - np.hypot((X * c + Y * s) / rx, (-X * s + Y * c) / ry)) * rx)
    for p in ((0, -.42, .055, .2, 0), (.095, -.30, .04, .16, -.75), (.12, -.02, .036, .15, -.95), (.085, .22, .03, .12, -.8), (0, .55, .03, .07, 0), (.055, .47, .022, .06, -.7)): f = np.maximum(f, leaf(*p))
    f = np.maximum(f, on(.011 - x) * on(.5 - np.abs(y * 2 - .0))); f = np.maximum(f, on(.03 - np.hypot(x, y * 2 - .86)))
    lin = noise(seed, 60, 420, (.05, 1)) * .5 + noise(seed + 1, 60, 420, (1, .05)) * .5; w = noise(seed + 2, .8, 5)
    return np.ones((N, N, 3), np.float32) * (.79 + .045 * wide + .11 * f + .010 * lin + .014 * w)[..., None], f * 1.0 + lin * .12, np.clip(.84 - .32 * f - .05 * wide + .02 * lin, .3, 1)

def panel(seed=120, colours=('#6e4629', '#5b381f', '#3d2412'), shine=.32):
    g = grain(seed, 'y', 9); w = noise(seed + 4, .8, 6); fl = np.clip(noise(seed + 6, 4, 26, (1, .16)) - .9, 0, 2); c = wood_colour(g, colours[1], colours[2], colours[0]); return c * (1 + .05 * w + .06 * fl)[..., None], -g * .5, np.clip(shine + .13 * g + .03 * w, .14, 1)

def painted(seed=130):
    """Gloss paint over old boards and joinery: white, coloured by the room."""
    g = grain(seed, 'y', 8); b = noise(seed + 1, 20, 200, (1, .06)); w = noise(seed + 2, 1, 8); return np.ones((N, N, 3), np.float32) * (.92 - .012 * g + .008 * b + .012 * w)[..., None], b * .22 - g * .12, np.clip(.36 + .03 * b + .04 * w, .2, 1)

def tin(count=2, seed=140):
    """A pressed tin ceiling: squares with a rope border and a rosette."""
    u, v = grid(); a, b = np.mod(u * count, 1) - .5, np.mod(v * count, 1) - .5; x, y = np.abs(a), np.abs(b); q = np.maximum(x, y); R = np.hypot(a, b); th = np.arctan2(b, a); h = 3.2 * smooth(.5, .47, q) - 2.6 * smooth(.455, .43, q) + 1.6 * np.exp(-((q - .40) / .014) ** 2) * (1 + .4 * np.sin((x + y) * 150))
    petal = .20 * (.62 + .38 * np.abs(np.cos(4 * th))); h += 3.2 * np.sqrt(np.clip(1 - (R / petal) ** 2, 0, 1)) - 1.8 * smooth(.055, .045, R) + 2.4 * np.sqrt(np.clip(1 - (R / .042) ** 2, 0, 1)) + 1.1 * np.exp(-((R - .27) / .01) ** 2)
    cor = np.hypot(.5 - .1 - x, .5 - .1 - y); h += 1.8 * np.sqrt(np.clip(1 - (cor / .055) ** 2, 0, 1)); w = noise(seed, 1, 7); return np.ones((N, N, 3), np.float32) * (.90 + .015 * w)[..., None] * np.array([1, .985, .95]), h * 1.6, np.clip(.44 + .04 * w, .2, 1)

def marble(seed=150):
    u, v = grid(); T = 6.2832; col = np.broadcast_to(rgb('#ece7dd'), (N, N, 3)).astype(np.float32).copy(); V = np.zeros((N, N), np.float32)
    for i, (ku, kv, amp, wid, dark) in enumerate(((1, 1, 1.5, .05, .55), (2, 1, 1.9, .03, .35), (1, 2, 2.2, .02, .3), (3, 2, 1.6, .014, .22))):
        w = noise(seed + 9 * i, .8, 7) * amp * .36 + noise(seed + 9 * i + 1, 6, 40) * amp * .075; fade = smooth(-.6, 1.1, noise(seed + 9 * i + 2, .8, 5)); V += dark * fade * np.exp(-np.abs(np.sin((ku * u + kv * v) * T / 2 + w)) / wid)
    f, cl = noise(seed + 3, 20, 200), noise(seed + 4, 1, 9); return mix(col, rgb('#7f7d7c'), np.clip(V, 0, .85)) * (1 + .03 * cl + .008 * f)[..., None], f * .02, np.clip(.16 + .06 * V + .01 * cl, .08, 1)

def tiles_white(count=8, seed=160):
    """Glazed white wall tiles, 15 cm, each a little out of true."""
    u, v = grid(); r = rng(seed); iy, ix = (v * count).astype(int), (u * count).astype(int); a, b = np.mod(u * count, 1), np.mod(v * count, 1); e = np.minimum(np.minimum(a, 1 - a), np.minimum(b, 1 - b)); t = smooth(.012, .03, e); pil = smooth(0, .16, e)
    j = r.normal(0, .018, (count, count))[iy, ix]; tx, ty = r.normal(0, .5, (2, count, count)); tilt = tx[iy, ix] * (a - .5) + ty[iy, ix] * (b - .5); f = noise(seed + 1, 2, 20); col = mix(np.broadcast_to(rgb('#9c9484'), (N, N, 3)), np.broadcast_to(rgb('#efece2'), (N, N, 3)) * (1 + j)[..., None], t); return col, t * 1.8 + pil * 1.4 + tilt * .8 + f * .1, np.where(t > .5, .13 + .02 * f, .75).clip(.08, 1)

SURFACES = {
    'parquet': herringbone, 'boards_oak': lambda: boards(11, ('#b98654', '#94632f', '#553214'), 7), 'boards_dark': lambda: boards(9, ('#6d4226', '#4b2a15', '#22100a'), 27, shine=.28), 'boards_worn': lambda: boards(8, ('#a78d6c', '#86694a', '#4a3524'), 57, gap=.0028, shine=.62),
    'tile_star': lambda: cement_tile('star'), 'tile_petal': lambda: cement_tile('petal', cols=('#e4d9c3', '#4a5a4a', '#7a2f2a', '#c99a3d'), seed=66), 'tile_checker': lambda: cement_tile('checker', 6, 70, ('#ddd4c2', '#2b2a2a', '#000000', '#000000')),
    'terracotta': terracotta, 'flagstone': flagstone, 'plaster': plaster, 'wallpaper': wallpaper, 'mahogany': panel, 'painted_wood': painted, 'tin_ceiling': tin, 'marble': marble, 'tiles_white': tiles_white,
}
DEPTH = {'plaster': .8, 'marble': .2, 'tin_ceiling': 1.0}   # how strongly the height bends the light

def write(name, out):
    c, h, r = SURFACES[name](); h = h.astype(np.float32); k = DEPTH.get(name, 1.0)
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * k; nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); n = np.stack([-gx * nz, gy * nz, nz], -1) * .5 + .5
    ao = np.clip(1 - np.clip(wrap_blur(h, 5) - h, 0, 6) * .16 - np.clip(wrap_blur(h, 14) - h, 0, 6) * .07, .3, 1); orm = np.stack([ao, r, np.zeros_like(ao)], -1); tot = 0
    for key, img in (('c', c), ('n', n), ('r', orm)):
        a = (np.clip(img, 0, 1) * 255 + .5).astype(np.uint8); s = SIZES[key]; a = cv2.resize(a, (s, s), interpolation=cv2.INTER_AREA) if s != N else a; p = os.path.join(out, f'{name}_{key}.webp'); Image.fromarray(a).save(p, quality=QUALITY[key], method=6); tot += os.path.getsize(p)
    print(f'{name:<13}{tot // 1024:>5} KB'); return tot

if __name__ == '__main__':
    out, names = sys.argv[1], sys.argv[2:] or list(SURFACES); os.makedirs(out, exist_ok=True); print('all', sum(write(n, out) for n in names) // 1024, 'KB')
