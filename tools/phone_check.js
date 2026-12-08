// Phone check: what the lab shows when opened with ?perf=1, so a real phone can be measured (load and frame rate),
// since this repo's own timings come from a software renderer. Pure helpers; tools/closeup_lab.js wires them in.

/** Settings: the query flag that turns the readout on, and the frame-rate window. */
export const PHONE_CHECK = { flag: 'perf', fpsWindowMs: 1000 };

/** True when the page's query string asks for the phone check (?perf=1, ?perf, ?perf=on). */
export function wantsPhoneCheck(search, P = PHONE_CHECK) {
  const v = new URLSearchParams(search).get(P.flag);
  return v != null && v !== '0' && v !== 'off';
}

/** Frames per second over a sliding window: tick(nowMs) each frame, returns the rate (null until a window has passed). */
export function fpsMeter(P = PHONE_CHECK) {
  const times = [];
  return (now) => {
    times.push(now); while (times.length && now - times[0] > P.fpsWindowMs) times.shift();
    if (times.length < 2 || now - times[0] < P.fpsWindowMs * 0.5) return null;
    return ((times.length - 1) * 1000) / (now - times[0]);
  };
}

/** The GPU's name from WebGL (null where the browser hides it). */
export function gpuName(gl) {
  try { const x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; } catch { return null; }
}

/** One line to screenshot: ready time (from navigation start), frame rate, device pixels, GPU. */
export function phoneLine({ readyMs, fps, dpr, gpu, heapMb }) {
  const parts = [`ready ${readyMs == null ? '…' : `${(readyMs / 1000).toFixed(2)} s`}`, `${fps == null ? '…' : fps.toFixed(0)} fps`, `${dpr}× dpr`];
  if (heapMb != null) parts.push(`${heapMb.toFixed(0)} MB heap`);
  parts.push(gpu || 'GPU hidden');
  return parts.join(' · ');
}
