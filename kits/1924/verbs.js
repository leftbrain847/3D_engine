// 1924 furniture verbs for verbs.js defaultVerbs(): the furniture kinds the 1924 interiors make (interiors.js records
// chair, stool, bench, counter and bed; the church layout turns its benches into pews). Seats are free unless taken.
const SIT = { id: 'sit', label: 'Sit', icon: 'seat', range: 1.2, when: (a, s) => !s.taken };

export const furnitureVerbs = {
  chair: [SIT],
  stool: [SIT],
  bench: [SIT],
  pew: [SIT],
  counter: [{ id: 'use', label: 'Use counter', icon: 'hand', range: 1.2 }],
  bed: [{ id: 'lie', label: 'Lie down', icon: 'bed', range: 1.2, when: (a, b) => !b.taken }],
  // hiding places in the finished rooms (interiors.js FINISH): free unless someone is already in there
  wardrobe: [{ id: 'hide', label: 'Hide', icon: 'hide', range: 1.0, when: (a, w) => !w.taken }],
  screen: [{ id: 'hide', label: 'Hide', icon: 'hide', range: 1.0, when: (a, w) => !w.taken }],
};
