#!/usr/bin/env python3
"""Outdoor surfaces, drawn from nothing: earth, grass, cobbles, stone slabs, old stucco. Every one tiles. For the street kit, 512 px:
   python3 tools/surfaces/make_ground.py kits/street_1924/ground [name ...]      -> <name>/diff.jpg, nor.jpg, arm.jpg (512 px)
The same way as make_surfaces.py: a colour, a height, a roughness."""
import sys, os, numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from make_surfaces import N, noise, grid, smooth, mix, rgb, rng, wrap_blur
OUT = 512
def flat(c): return np.broadcast_to(rgb(c), (N, N, 3)).astype(np.float32).copy()
def pebbles(seed, count, r0, r1, h=1.0):
    """Little stones pressed into the ground: height and a tint each."""
    r = rng(seed); H = np.zeros((N, N), np.float32); T = np.zeros((N, N), np.float32); M = np.zeros((N, N), np.float32)
    for _ in range(count):
        a, b, t = r.uniform(r0, r1), r.uniform(.6, 1), r.uniform(0, 3.14); cx, cy = r.uniform(0, N, 2); R = int(a) + 2; ys, xs = np.arange(-R, R + 1), np.arange(-R, R + 1); X, Y = np.meshgrid(xs, ys); c, s = np.cos(t), np.sin(t); q = np.hypot((X * c + Y * s) / a, (-X * s + Y * c) / (a * b)); d = np.sqrt(np.clip(1 - q ** 2, 0, 1)) * a * h; ix = np.ix_((ys + int(cy)) % N, (xs + int(cx)) % N); on = d > H[ix]; H[ix] = np.where(on, d, H[ix]); T[ix] = np.where(on, r.normal(), T[ix]); M[ix] = np.maximum(M[ix], smooth(1.0, .8, q))
    return H, T, M

def earth():
    a, b, c = noise(1, 1, 5), noise(2, 5, 40), noise(3, 60, 400); H, T, M = pebbles(4, 1500, 1.5, 5.5, .5); H2, T2, M2 = pebbles(5, 90, 5, 12, .45); crack = np.clip(1 - np.abs(noise(6, 2, 11)) * 16, 0, 1) * smooth(1.1, 1.9, noise(7, 1, 5)) * .6
    col = mix(flat('#a98a64'), rgb('#c2a57c'), np.clip(.5 + .2 * a + .13 * b, 0, 1)) * (1 + .05 * c)[..., None]; col = mix(col, rgb('#8f7557'), np.clip(.25 * noise(8, 2, 12) - .1, 0, .5)); stone = flat('#a79a86') * (1 + .12 * T)[..., None]; col = mix(col, stone, M * .75); col = mix(col, flat('#b0a593') * (1 + .1 * T2)[..., None], M2 * .85); col = col * (1 - .35 * crack)[..., None]
    return col, b * .9 + c * .35 + H + H2 - crack * 2, np.clip(.93 - .1 * M2, .4, 1)
def grass():
    r = rng(21); H = noise(22, 3, 20) * 1.5; col = mix(flat('#4b5a26'), rgb('#6b6a3a'), np.clip(.4 + .3 * noise(23, 1, 8), 0, 1)); C = (np.clip(col, 0, 1) * 255).astype(np.uint8); Z = np.zeros((N, N), np.float32)
    pal = [np.array(rgb(c)) * 255 for c in ('#5d7430', '#6f8a3c', '#7f9446', '#8d9a52', '#a39c5c', '#4e6428', '#566e2c')]; big = noise(24, 1, 7)
    for k in range(26000):
        x, y = r.uniform(0, N, 2); L = r.uniform(9, 24); a = r.normal(-1.57, .85); bend = r.normal(0, .5); w = 1 if r.random() < .6 else 2; j = min(6, int(np.clip(r.normal(2.4 + big[int(y), int(x)] * .9, 1.4), 0, 6))); sh = .62 + .5 * (k / 26000) + r.normal(0, .06); c = tuple(float(v) for v in np.clip(pal[j] * sh, 0, 255))
        p = np.array([[x + L * t * np.cos(a + bend * t), y + L * t * np.sin(a + bend * t)] for t in (0, .35, .7, 1)])
        for ox in (0, -N, N):
            for oy in (0, -N, N):
                q = p + [ox, oy]
                if q.max() < 0 or q.min() > N: continue
                i = q.round().astype(np.int32).reshape(-1, 1, 2); cv2.polylines(C, [i], False, c, w, cv2.LINE_AA); cv2.polylines(Z, [i], False, 1.0 + 3.2 * k / 26000, w, cv2.LINE_AA)
    return C.astype(np.float32) / 255, H + Z, np.clip(.88 + .03 * noise(25, 2, 20), .5, 1)
def cobbles():
    r = rng(41); rows, cols = 9, 8; u, v = grid(); w1, w2 = noise(42, 3, 14) * .006, noise(43, 3, 14) * .006; y = np.mod(v + w1, 1) * rows; iy = y.astype(int) % rows; x = np.mod(u + w2 + (iy % 2) * .5 / cols, 1) * cols; ix = x.astype(int) % cols; J = r.normal(0, .06, (2, rows, cols)); a, b = np.abs(np.mod(x, 1) - .5 + J[0][iy, ix] * .6), np.abs(np.mod(y, 1) - .5 + J[1][iy, ix] * .5)
    q = (np.clip(a / .5, 0, 1.4) ** 3.4 + np.clip(b / .5, 0, 1.4) ** 3.4) ** (1 / 3.4); dome = np.sqrt(np.clip(1 - (q / .97) ** 2.6, 0, 1)); on = smooth(1.0, .9, q); t = r.normal(0, 1, (rows, cols))[iy, ix]; t2 = r.normal(0, 1, (rows, cols))[iy, ix]; f, c = noise(44, 20, 260), noise(45, 3, 20)
    st = mix(flat('#7f7a70'), rgb('#9a8f7e'), np.clip(.5 + .3 * t, 0, 1)); st = mix(st, rgb('#6d6f72'), np.clip(.25 * t2, 0, .5)); st = st * (1 + .06 * f + .05 * c + .1 * (dome - .6))[..., None]; return mix(flat('#7d6d54') * (1 + .08 * f)[..., None], st, on), dome * 9 + t * .6 + f * .25, np.clip(.72 - .14 * dome + .05 * f + (1 - on) * .2, .3, 1)
def slabs():
    r = rng(61); rows = 3; u, v = grid(); w = noise(62, 3, 20) * .0014; vv = np.mod(v + w, 1); E = np.ones((N, N), np.float32); T = np.zeros((N, N), np.float32); L = np.zeros((N, N), np.float32)
    for k in range(rows):
        m0 = (vv * rows).astype(int) == k; cuts = np.sort((np.arange(3) + r.uniform(-.2, .2, 3)) / 3 + (k % 2) * .17); uu = np.mod(u + w - cuts[0], 1); c = np.append(cuts - cuts[0], 1)
        for q in range(3): m = m0 & (uu >= c[q]) & (uu < c[q + 1]); fy = np.mod(vv * rows, 1); E[m] = np.minimum(np.minimum(uu - c[q], c[q + 1] - uu), np.minimum(fy, 1 - fy) / rows)[m]; T[m] = r.normal(); L[m] = r.normal()
    t = smooth(.0025, .0075, E); wear = smooth(0, .05, E); f, c = noise(63, 20, 300), noise(64, 2, 14); pit = np.clip(noise(65, 30, 180) - 1.9, 0, 1.5); col = mix(flat('#a89c86'), rgb('#8f8674'), np.clip(.5 + .28 * T + .15 * c, 0, 1)) * (1 + .05 * f - .12 * (1 - wear) - .2 * pit)[..., None]
    return mix(flat('#6b5c45') * (1 + .08 * f)[..., None], col, t), t * 4 + wear * 1.2 + L * .5 + f * .25 - pit * 1.6 + c * .4, np.clip(.8 + .04 * f + (1 - t) * .12 - .05 * wear, .4, 1)
def stucco_old():
    a, b, c = noise(81, 1, 5), noise(82, 4, 36), noise(83, 40, 380); tr = noise(84, 4, 40, (.3, 1)); u, v = grid(); m = noise(85, 2, 13) + .35 * noise(86, 12, 70); gone = smooth(2.12, 2.2, m); rim = smooth(2.0, 2.14, m) - gone; crack = np.clip(1 - np.abs(noise(87, 1.2, 8)) * 26, 0, 1) * smooth(.3, 1.2, noise(88, .8, 4))
    rows, cols = 14, 7; iy = (v * rows).astype(int); x = np.mod(u * cols + (iy % 2) * .5, 1); y = np.mod(v * rows, 1); e = np.minimum(np.minimum(x, 1 - x) / cols, np.minimum(y, 1 - y) / rows); br = smooth(.003, .008, e); bt = rng(89).normal(0, .1, (rows, cols + 1))[iy, ((u * cols + (iy % 2) * .5).astype(int)) % cols]
    pl = flat('#efe6d6') * (1 + .035 * a + .03 * b + .02 * c)[..., None]; pl = mix(pl, rgb('#c9b594'), np.clip(.2 * noise(90, 1, 9) - .06, 0, .45)); pl = pl * (1 - .4 * crack - .12 * rim)[..., None]; bk = mix(flat('#a99a80'), flat('#b0785a') * (1 + bt + .08 * c)[..., None], br)
    return mix(pl, bk, gone), (1 - gone) * 5 + b * .5 + tr * .5 + c * .2 - crack * 2.2 + gone * (br * 2 + c * .4), np.clip(.9 - .03 * a + .06 * gone, .5, 1)
ALL = {'earth': earth, 'grass': grass, 'cobbles': cobbles, 'stone_slabs': slabs, 'stucco_old': stucco_old}
def write(name, out):
    c, h, r = ALL[name](); h = h.astype(np.float32); gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5; z = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); n = np.stack([-gx * z, gy * z, z], -1) * .5 + .5; ao = np.clip(1 - np.clip(wrap_blur(h, 5) - h, 0, 8) * .11 - np.clip(wrap_blur(h, 14) - h, 0, 8) * .05, .3, 1); c = c * (.55 + .45 * ao)[..., None]; d = os.path.join(out, name); os.makedirs(d, exist_ok=True); tot = 0
    for k, img, q in (('diff', c, 82), ('nor', n, 80), ('arm', np.stack([ao, r, np.zeros_like(ao)], -1), 74)):
        a = cv2.resize((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8), (OUT, OUT), interpolation=cv2.INTER_AREA); p = os.path.join(d, k + '.jpg'); Image.fromarray(a).save(p, quality=q, optimize=False, progressive=True); tot += os.path.getsize(p)
    print(f'{name:<12}{tot // 1024} KB')
if __name__ == '__main__':
    for n in sys.argv[2:] or ALL: write(n, sys.argv[1])
