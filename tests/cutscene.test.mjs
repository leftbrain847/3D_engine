import test from 'node:test'; import assert from 'node:assert/strict';
import { bodyPoint, createLetterbox, cutAt, CUTSCENE, cutsOf, shotAge, shotCamera, shotLength } from '../src/cutscene.js';
const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${a} != ${b}`)), A = { x: 10, y: 1, z: -4, heading: Math.PI / 2 };
const film = { cuts: [{ seconds: 1, camera: [0, 1, 4], look: [0, 1, 0], fov: 40, to: { camera: [0, 1, 2], fov: 50 } }, { seconds: 2, slow: 0.5, camera: [1, 0, 5], follow: 'him', look: [0, 0.5, 0], fov: 60 }] };

test('one view is one cut; several run one after another', () => { assert.equal(cutsOf({ camera: [0, 0, 1], look: [0, 0, 0], fov: 50 })[0].seconds, CUTSCENE.seconds); assert.equal(shotLength(film), 3); assert.equal(cutAt(film, 0.5).i, 0); assert.equal(cutAt(film, 2).u, 0.5); assert.equal(cutAt(film, 99).u, 1); });
test('it eases from where a cut starts to where it ends, measured from the anchor', () => { near(shotCamera(film, A, 0.5, CUTSCENE, 0).pos, [14, 2, -4]); const m = shotCamera(film, A, 0.5, CUTSCENE, 0.5); near(m.pos, [13, 2, -4]); assert.ok(Math.abs(m.fov - 45) < 1e-9); });
test('it follows a body, and looks at the anchor when there is none', () => { near(shotCamera(film, A, 0.5, CUTSCENE, 2, () => ({ x: 1, y: 2, z: 3 })).at, [1, 2.5, 3]); near(shotCamera(film, A, 0.5, CUTSCENE, 2, () => null).at, [10, 1.5, -4]); });
test('each cut runs at its own speed', () => { assert.ok(Math.abs(shotAge(film, 3) - (0.6 + 1)) < 1e-9); assert.ok(Math.abs(shotAge(film, 0.5) - 0.3) < 1e-9); });
test('the point of a body: his middle standing, low when he is down', () => { assert.equal(bodyPoint({ x: 0, y: 1, z: 0 }).y, 1.9); assert.equal(bodyPoint({ x: 0, y: 0, z: 0, standing: false }).y, 0.3); });
test('the letterbox: shown and hidden once, a tap skips and goes no further', () => {
  const on = {}, keys = []; const el = () => ({ style: {}, addEventListener(k, f) { on[k] = f; }, querySelectorAll: () => [{ style: {} }, { style: {} }], querySelector: () => ({ style: {} }), appendChild() {}, classList: { set: new Set(), toggle(k, v) { this.set[v ? 'add' : 'delete'](k); } } });
  const body = el(), doc = { createElement: el, head: el(), body }, was = globalThis.addEventListener; globalThis.addEventListener = (k, f) => keys.push(f); let n = 0; const L = createLetterbox(() => n++, CUTSCENE, doc); globalThis.addEventListener = was;
  L.show(true); assert.ok(body.classList.set.has('cutscene')); let stopped = 0; const e = { pointerId: 1, stopPropagation() { stopped++; }, preventDefault() {} }; on.pointerdown(e); on.pointerup(e); assert.equal(n, 1); assert.equal(stopped, 2); L.show(false); assert.ok(!body.classList.set.has('cutscene'));
});
