// Transforma a lista de peças de cada arma (src/game/residents/weaponShapes.ts) em fórmulas de distância para rooms.glsl. Assim a arma parada
// na fábrica e a que um dia estará na mão de um Red têm a mesma forma, escrita uma vez só.
import { boundsOf, WEAPON_SHAPES } from '../../src/game/residents/weaponShapes.ts';

/** O material de cada peça: as constantes de rooms.glsl. */
const MATERIAL = {
  wood: 'RIFLE', gunmetal: 'GUNMETAL', steel: 'BEARING', black: 'BLACK_PART', red: 'RED_PART', copper: 'COIL', shell: 'BOT', glow: 'DRONE_EYE', string: 'FLOSS',
};
/** Em GLSL, todo número leva ponto. */
const num = (value) => value.toFixed(4);
const vec = ([x, y, z = 0]) => `vec3(${[x, y, z].map(num).join(', ')})`;

function distance(piece) {
  if (piece.kind === 'rod') return `taper(q, ${vec(piece.from)}, ${vec(piece.to)}, ${num(piece.radius)}, ${num(piece.end ?? piece.radius)})`;
  const local = `(q - ${vec(piece.at)})`;
  if (piece.kind === 'box') {
    const round = Math.min(0.1, ...piece.half.map((half) => half * 0.9));
    return `box(${piece.tilt ? `tilted(${local}, ${num(piece.tilt)})` : local}, ${vec(piece.half)}, ${num(round)})`;
  }
  const p = piece.axis === 'x' ? `${local}.zyx` : local;
  const disc = `cylz(${p}, ${num(piece.half)}, ${num(piece.radius)}, .04)`;
  return piece.hole ? `max(${disc}, -cylz(${p}, 9., ${num(piece.hole)}, .01))` : disc;
}

/** Uma função por arma: `weapon_bow(m, q)`, com `q` em unidades do mapa, a partir da mão que a segura. */
export const weaponGlsl = () => Object.entries(WEAPON_SHAPES).map(([id, pieces]) => {
  const { min, max } = boundsOf(pieces);
  const middle = min.map((v, i) => (v + max[i]) / 2);
  const half = min.map((v, i) => (max[i] - v) / 2);
  return `void weapon_${id}(inout vec2 m, vec3 q) {
  q /= uCm;
  // De longe, basta a caixa em volta dela
  float around = box(q - ${vec(middle)}, ${vec(half)}, 0.);
  if (around > 1.) { add(m, around * uCm, ${MATERIAL[pieces[0].material]}); return; }
${pieces.map((piece) => `  add(m, ${distance(piece)} * uCm, ${MATERIAL[piece.material]});`).join('\n')}
}`;
}).join('\n');
