// Escreve, para rooms.glsl, os lugares e as medidas da academia, a partir de GYM (sim/furniture/gym.ts), pelo nome, como atelier-glsl.mjs.
import * as layout from '../../src/game/scenery/rooms.ts';
import { GYM } from '../../src/sim/furniture/index.ts';

export function gymGlsl() {
  const { rack, tower, weights, disc, poster, tub, bag, locks, dumbbells, marbles } = GYM;
  // No jogo, a profundidade cresce para o fundo; no shader, z cresce para a frente
  const z = (depth) => layout.AISLE + layout.FLOOR_LIP - depth;
  const vec = (...numbers) => `vec${numbers.length}(${numbers.map((n) => n.toFixed(3)).join(', ')})`;
  const list = (name, items) => `const vec4 ${name}[${items.length}] = vec4[](${items.join(', ')});`;
  return [
    ['RACK_PLACE', vec(rack.x, z(rack.depth))], ['RACK_SIZE', vec(rack.apart, rack.radius, rack.height)],
    ['SIGN_PLACE', vec(rack.x, rack.sign.y, z(GYM.bar.depth))], ['SIGN_SIZE', vec(rack.sign.halfWidth, rack.sign.halfTall)],
    ['GANTRY_PLACE', vec(tower.x, z(tower.depth))], ['GANTRY_SIZE', vec(tower.apart, tower.height, tower.pulley, tower.reel)],
    ['GANTRY_ROD', tower.rod.toFixed(2)], ['HANDLE_X', GYM.handle.x.toFixed(2)], ['WEIGHT_SIZE', vec(weights.halfWidth, weights.floor, weights.halfDepth)],
    ['MIRROR_PLACE', vec(disc.x, disc.y, disc.radius)],
    ['POSTER_PLACE', vec(poster.x, poster.y, poster.halfWidth, poster.halfTall)],
    ['TUB_PLACE', vec(tub.x, z(tub.depth), tub.radius, tub.height)],
    ['BAG_PLACE', vec(bag.x, bag.y, z(bag.depth))], ['BAG_SIZE', vec(bag.radius, bag.height)],
  ].map(([name, value]) => `#define ${name} ${value}`).concat(
    list('LOCK_AT', locks.map((one) => vec(one.x, z(one.depth), one.half, one.turn))),
    list('DUMBBELL_AT', dumbbells.map((one) => vec(one.x, z(one.depth), one.half, one.turn))),
    `const vec3 MARBLE_AT[${marbles.length}] = vec3[](${marbles.map((one) => vec(one.x, z(one.depth), one.radius)).join(', ')});`,
  ).join('\n');
}
