// Escreve, para rooms.glsl, os lugares e as medidas do estande de tiro, a partir de RANGE (sim/furniture/range.ts), como gym-glsl.mjs.
import * as layout from '../../src/game/scenery/rooms.ts';
import { RANGE, RANGE_POSTS, RANGE_TASKS } from '../../src/sim/furniture/index.ts';

export function rangeGlsl() {
  const { target, sponge, counter, muffs, goggles, coaster, thimbles } = RANGE;
  // No jogo, a profundidade cresce para o fundo; no shader, z cresce para a frente
  const z = (depth) => layout.AISLE + layout.FLOOR_LIP - depth;
  const vec = (...numbers) => `vec${numbers.length}(${numbers.map((n) => n.toFixed(3)).join(', ')})`;
  return [
    // O que é da raia, a partir de quem atira
    ['SPONGE_FROM', vec(sponge.x, -sponge.depth)], ['SPONGE_SIZE', vec(sponge.halfWidth, sponge.height, sponge.half)], ['SPONGE_PAD', sponge.pad.toFixed(3)], ['SPONGE_TURN', sponge.turn.toFixed(4)],
    ['COUNTER_FROM', vec(counter.x, -counter.depth)], ['COUNTER_SIZE', vec(counter.halfWidth, counter.height, counter.half)], ['COUNTER_TURN', counter.turn.toFixed(4)],
    ['HOOK_FROM', vec(target.x, -target.depth)],
    ['MUFFS_PLACE', vec(muffs.x, muffs.y)], ['GOGGLES_PLACE', vec(goggles.x, goggles.y)],
    ['COASTER_PLACE', vec(coaster.x, coaster.y, coaster.radius)], ['THIMBLE_PLACE', vec(thimbles.x, z(thimbles.depth), thimbles.radius, thimbles.height)],
  ].map(([name, value]) => `#define ${name} ${value}`).concat(
    `const vec2 LANE_AT[2] = vec2[](${RANGE_TASKS.map((task) => vec(RANGE_POSTS[task].x, z(RANGE_POSTS[task].depth))).join(', ')});`,
  ).join('\n');
}
