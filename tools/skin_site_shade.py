# The face skin texture's own light and shade at each measured skin site and region (FACE_RENDER.siteShade): the mean of the face
# shader's shadeK (src/face_skin.js: mix(1, clamp(L / fMeanL, shade), detailMix), L the texel's linear luma) over each
# site's mask, weighted by the mask, sampled at the body's vertices. The shader multiplies the tone by this, so the
# site's rendered albedo is tone x this x the site's tint.
#   node tools/skin_site_shade.mjs > /tmp/body.json   (the body's rest positions, uvs and skin regions)
#   python3 -I tools/skin_site_shade.py kits/football/assets/players/skin_medium.webp /tmp/body.json
# Needs numpy and Pillow. Prints JSON for FACE_RENDER.siteShade.
import json, sys
import numpy as np
from PIL import Image

tex, body = sys.argv[1], sys.argv[2]
J = json.load(open(body))
P = np.array(J['p']).reshape(-1, 3); U = np.array(J['uv']).reshape(-1, 2)
A = np.array(J['A']).reshape(-1, 4); B = np.array(J['B']).reshape(-1, 4)
img = np.asarray(Image.open(tex).convert('RGB')).astype(float) / 255
lin = np.where(img <= 0.04045, img / 12.92, ((img + 0.055) / 1.055) ** 2.4)
Lm = lin @ np.array([0.299, 0.587, 0.114])
meanL, lo, hi, mix = J['meanL'], J['shade'][0], J['shade'][1], J['detailMix']
h, w = Lm.shape
x = np.clip((U[:, 0] * w).astype(int), 0, w - 1); y = np.clip((U[:, 1] * h).astype(int), 0, h - 1)
k = 1 + (np.clip(Lm[y, x] / meanL, lo, hi) - 1) * mix

def ss(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

X = np.abs(P[:, 0]); Y = P[:, 1]; Z = P[:, 2]
S = J['sites']
head = ss(1.56, 1.6, Y)
masks = {}
patches = {k: S[k] for k in ('cheek', 'nose', 'chin')}; patches.update(J.get('regions', {}))  # the webcam regions (FACE_RENDER.regions) too
for name, m in patches.items():
    d = np.hypot((X - m['at'][0]) * m['scale'][0], (Y - m['at'][1]) * m['scale'][1])
    masks[name] = (1 - ss(m['r'][0], m['r'][1], d)) * (Z > m['z']) * head
m = S['forehead']
masks['forehead'] = ss(m['y'][0], m['y'][1], Y) * (1 - ss(m['x'][0], m['x'][1], X)) * (Z > m['z']) * head
tw = np.maximum(A.sum(1) + B[:, :3].sum(1), 0.01)
m = S['neck']
masks['neck'] = ss(m['y'][0], m['y'][1], Y) * (1 - ss(m['y'][2], m['y'][3], Y)) * (1 - ss(m['x'][0], m['x'][1], X))
masks['hand'] = ss(S['hand']['share'][0], S['hand']['share'][1], B[:, 0] / tw)
out = {}
for name, m in masks.items():
    core = m > 0.5  # the site's core: where its tint is mostly applied
    out[name] = round(float((k[core] * m[core]).sum() / m[core].sum()), 3)
    print(name, int(core.sum()), out[name], file=sys.stderr)
print(json.dumps(out))

# With a third argument: the texture's shade (k - 1, the shader's relative change) as a frontal map of the face for
# tools/skin_blotch.mjs (its MAP: 180 x 240 at 1 mm, the eyes' middle at column 90, row 88), front-most surface only.
if len(sys.argv) > 3 and J.get('index'):
    W, H, eyeY, mm = 180, 240, J['eyeY'], 0.001
    zb = np.full((H, W), -1e9); out_k = np.full((H, W), np.nan)
    T = np.array(J['index']).reshape(-1, 3)
    px = P[:, 0] / mm + W / 2; py = (eyeY - P[:, 1]) / mm + 88
    for a, b, c in T:
        xs, ys = px[[a, b, c]], py[[a, b, c]]
        if xs.max() < 0 or xs.min() >= W or ys.max() < 0 or ys.min() >= H or min(P[a, 2], P[b, 2], P[c, 2]) < 0.04: continue
        x0, x1 = max(0, int(np.floor(xs.min()))), min(W - 1, int(np.ceil(xs.max()))); y0, y1 = max(0, int(np.floor(ys.min()))), min(H - 1, int(np.ceil(ys.max())))
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        d = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
        if abs(d) < 1e-9: continue
        l0 = ((ys[1] - ys[2]) * (gx - xs[2]) + (xs[2] - xs[1]) * (gy - ys[2])) / d
        l1 = ((ys[2] - ys[0]) * (gx - xs[2]) + (xs[0] - xs[2]) * (gy - ys[2])) / d
        l2 = 1 - l0 - l1
        inside = (l0 >= 0) & (l1 >= 0) & (l2 >= 0)
        if not inside.any(): continue
        z = l0 * P[a, 2] + l1 * P[b, 2] + l2 * P[c, 2]
        u = l0 * U[a, 0] + l1 * U[b, 0] + l2 * U[c, 0]; v = l0 * U[a, 1] + l1 * U[b, 1] + l2 * U[c, 1]
        tx = np.clip((u * w).astype(int), 0, w - 1); ty = np.clip((v * h).astype(int), 0, h - 1)
        kk = 1 + (np.clip(Lm[ty, tx] / meanL, lo, hi) - 1) * mix
        for (iy, ix) in zip(*np.nonzero(inside)):
            Y, X = y0 + iy, x0 + ix
            if z[iy, ix] > zb[Y, X]: zb[Y, X] = z[iy, ix]; out_k[Y, X] = kk[iy, ix] - 1
    out_k = np.where(np.isnan(out_k), np.nanmean(out_k), out_k)
    json.dump({'W': W, 'H': H, 'k': [round(float(x), 5) for x in out_k.ravel()]}, open(sys.argv[3], 'w'))
    print('map', sys.argv[3], file=sys.stderr)
