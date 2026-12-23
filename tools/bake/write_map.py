"""The baked light as a picture: red the lamps, green the sky, both as square roots of their share of the brightest; blue spare. Softened a little inside each face; the gaps between faces filled from their edges."""
import sys, json, numpy as np, cv2
from PIL import Image
out, _, faces, file, way, q = sys.argv[1:]; F = json.load(open(faces)); W, H = F['width'], F['height']
E = np.fromfile(out, np.float32)[:W * H * 5].reshape(H, W, 5); img = np.zeros((H, W, 3), np.float32); P = 2; turn = np.full((H, W, 3), .5, np.float32)
for f in F['faces'].values():
    x, y, w, h = f['x'], f['y'], f['w'], f['h']; a = E[y:y + h, x:x + w, :2].copy(); d = cv2.copyMakeBorder(cv2.GaussianBlur(E[y:y + h, x:x + w, 2:].copy(), (0, 0), 1.2), P, P, P, P, cv2.BORDER_REPLICATE) * .5 + .5; turn[y - P:y + h + P, x - P:x + w + P] = d[:H - y + P, :W - x + P]
    for k in range(2): a[..., k] = cv2.bilateralFilter(np.sqrt(np.clip(a[..., k] / F['range'][k], 0, 1)), 5, .06, 1.4)
    b = cv2.copyMakeBorder(a, P, P, P, P, cv2.BORDER_REPLICATE); img[y - P:y + h + P, x - P:x + w + P, :2] = b[:H - y + P, :W - x + P]
Image.fromarray((img * 255 + .5).clip(0, 255).astype(np.uint8)).save(file, quality=int(q), method=6)
Image.fromarray((cv2.resize(turn, (W // 2, H // 2), interpolation=cv2.INTER_AREA) * 255 + .5).clip(0, 255).astype(np.uint8)).save(way, quality=int(q) - 4, method=6)
