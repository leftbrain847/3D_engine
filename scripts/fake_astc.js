// For tests on a machine whose graphics have no ASTC: stands in for the driver. The page thinks it has the format; every packed picture is
// unpacked here and sent as plain dots, so what is drawn is what a phone would draw. Only knows the two kinds of block pack_textures.js writes.
// In a page, before anything makes a context:  fakeAstc(WebGL2RenderingContext.prototype)
export const unpackBlock = (d, o, out) => { // 16 bytes -> out[64], rgba
  const mode = d[o] | ((d[o + 1] & 7) << 8), cem = ((d[o + 1] >> 5) | (d[o + 2] << 3)) & 15, solid = mode === 0x53; if (!(solid && cem === 8) && !(mode === 0x42 && cem === 12)) throw new Error(`block ${mode.toString(16)} ${cem}`);
  const at = (p) => (d[o + (p >> 3)] >> (p & 7)) & 1, byte = (p) => { let v = 0; for (let i = 0; i < 8; i++) v |= at(p + i) << i; return v; }, n = solid ? 3 : 4, bits = solid ? 3 : 2, a = [255, 255, 255, 255], b = [255, 255, 255, 255];
  for (let i = 0; i < n; i++) { a[i] = byte(17 + i * 16); b[i] = byte(25 + i * 16); } if (b[0] + b[1] + b[2] < a[0] + a[1] + a[2]) throw new Error('ends out of order');
  for (let i = 0; i < 16; i++) { let w = 0; for (let j = 0; j < bits; j++) w |= at(127 - i * bits - j) << j; w = solid ? (w << 3) | w : (w << 4) | (w << 2) | w; if (w > 32) w++; for (let c = 0; c < 4; c++) out[i * 4 + c] = Math.round((a[c] * (64 - w) + b[c] * w) / 64); }
};
export function unpackImage(d, w, h) { const out = new Uint8Array(w * h * 4), bw = Math.ceil(w / 4), B = new Uint8Array(64); for (let k = 0; k < d.length / 16; k++) { unpackBlock(d, k * 16, B); const x0 = (k % bw) * 4, y0 = Math.floor(k / bw) * 4; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (x0 + x < w && y0 + y < h) for (let c = 0; c < 4; c++) out[((y0 + y) * w + x0 + x) * 4 + c] = B[(y * 4 + x) * 4 + c]; } return out; }
export function fakeAstc(P, count = { sent: 0 }) {
  const ext = P.getExtension, list = P.getSupportedExtensions, store = P.texStorage2D, sub = P.texSubImage2D, E = { COMPRESSED_RGBA_ASTC_4x4_KHR: 0x93b0, COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR: 0x93d0 };
  P.getExtension = function (n) { return n === 'WEBGL_compressed_texture_astc' ? E : ext.call(this, n); }; P.getSupportedExtensions = function () { return [...list.call(this), 'WEBGL_compressed_texture_astc']; };
  P.texStorage2D = function (t, l, f, w, h) { return store.call(this, t, l, f === 0x93b0 ? this.RGBA8 : f === 0x93d0 ? this.SRGB8_ALPHA8 : f, w, h); };
  P.compressedTexSubImage2D = function (t, l, x, y, w, h, f, d) { count.sent += d.length; const flip = this.getParameter(this.UNPACK_FLIP_Y_WEBGL), row = this.getParameter(this.UNPACK_ALIGNMENT), pre = this.getParameter(this.UNPACK_PREMULTIPLY_ALPHA_WEBGL); this.pixelStorei(this.UNPACK_FLIP_Y_WEBGL, false); this.pixelStorei(this.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); this.pixelStorei(this.UNPACK_ALIGNMENT, 4); sub.call(this, t, l, x, y, w, h, this.RGBA, this.UNSIGNED_BYTE, unpackImage(d, w, h)); this.pixelStorei(this.UNPACK_FLIP_Y_WEBGL, flip); this.pixelStorei(this.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre); this.pixelStorei(this.UNPACK_ALIGNMENT, row); };
  return count;
}
