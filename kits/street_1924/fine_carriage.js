// A horse in front of a carriage or a cart: the detailed horse (fine_horse.js) between the shafts of a baked vehicle
// (the `carriage` set in base/), wheels that roll with the ground, a fore-carriage that steers, and reins from the bit
// through the harness to the driver's hands. It drives with src/vehicles.js's horse-and-cart kind.
// Kit rules: imports nothing from src/ or three; the game passes T and the prop sets it already has.
//
//   await props.load('carriage');                                          // src/prop_sets.js over street1924Kit.base
//   const c = makeFineCarriage(T, props, horseModel, { kind: 'victoria', coat: 'black' });   // or 'farm_cart'
//   scene.add(c.root);
//   c.update(dt, { speed: v.speed, steer: steerAngle(v), distance, hands: { l, r } });       // hands: the driver's, world points; leave out for reins tied to the rail
//   c.seats;                                                               // where people sit: the driver first
import { FINE_HORSE, makeFineHorse, makeReins } from './fine_horse.js';

export const FINE_CARRIAGES = {
  // origin: under the rear axle (carriage) or the axle (cart), front +z. horse: metres ahead of the pivot. rail: where the reins hang with nobody driving
  victoria: { item: 'victoria', pivot: 1.62, horse: 2.12, front: ['wheel_front_left', 'wheel_front_right'], wheels: { wheel_front_left: 0.42, wheel_front_right: 0.42, wheel_rear_left: 0.56, wheel_rear_right: 0.56 }, rail: [0.16, 1.40, 2.16], maxSteer: 0.5 },
  farm_cart: { item: 'farm_cart', pivot: 0, horse: 2.5, front: [], wheels: { wheel_left: 0.66, wheel_right: 0.66 }, rail: [0.16, 1.32, 0.98], maxSteer: 0 },
};

export function makeFineCarriage(T, props, model, o = {}, C = FINE_CARRIAGES) {
  const { THREE } = T, K = C[o.kind ?? 'victoria']; if (!K) throw new Error(`fine_carriage: no '${o.kind}' (have ${Object.keys(C).join(', ')})`);
  const root = new THREE.Group(), body = props.make(K.item, o), parts = body.userData.parts, fore = parts.fore ?? body, horse = makeFineHorse(T, model, { coat: o.coat ?? 'bay', tack: 'harness', phase: o.phase }), reins = makeReins(T); root.name = `fine_${K.item}`; root.add(body, reins.mesh);
  if (parts.fore) for (const n of K.front) { const w = parts[n]; w.position.z -= K.pivot; fore.add(w); } // the front wheels turn with the axle they are on
  horse.root.position.z = K.horse + (parts.fore ? 0 : K.pivot); fore.add(horse.root);
  const P = (n) => horse.pin(`harness_${n}`), hold = { bitL: P('bit_L'), bitR: P('bit_R'), terL: P('terret_L'), terR: P('terret_R') }, at = Object.fromEntries(['bitL', 'bitR', 'terL', 'terR', 'l', 'r'].map((k) => [k, new THREE.Vector3()])), left = [at.bitL, at.terL, at.l], right = [at.bitR, at.terR, at.r], back = new THREE.Matrix4();
  const turned = Object.fromEntries(Object.keys(K.wheels).map((n) => [n, { g: parts[n], r: K.wheels[n], way: parts[n].rotation.y ? -1 : 1, inner: parts[n].children[0] }]));
  let roll = 0; const seats = (body.userData.prop.spots ?? []).filter((s) => s.verb === 'drive' || s.verb === 'sit');
  const api = {
    root, body, horse, seats,
    /** speed m/s, steer rad (+ left), distance m to the camera (detail; reins go beyond 20 m), hands { l, r } in world space. */
    update(dt, { speed = 0, steer = 0, distance = null, hands = null } = {}) {
      horse.update(dt, speed, distance); roll += speed * dt; for (const w of Object.values(turned)) w.inner.rotation.x = (w.way * roll) / w.r; if (parts.fore) fore.rotation.y = Math.max(-K.maxSteer, Math.min(K.maxSteer, steer));
      reins.mesh.visible = distance == null || distance < 20; if (!reins.mesh.visible) return;
      root.updateWorldMatrix(true, true); back.copy(root.matrixWorld).invert(); for (const k of ['bitL', 'bitR', 'terL', 'terR']) hold[k].getWorldPosition(at[k]).applyMatrix4(back);
      if (hands) { at.l.copy(hands.l).applyMatrix4(back); at.r.copy(hands.r).applyMatrix4(back); } else { at.l.set(K.rail[0], K.rail[1], K.rail[2]); at.r.set(-K.rail[0], K.rail[1], K.rail[2]); } reins.update(left, right);
    },
    dispose() { horse.dispose(); reins.dispose(); root.removeFromParent(); },
  };
  api.update(0); return api;
}
export { FINE_HORSE };
