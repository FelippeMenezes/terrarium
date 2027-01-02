// Escreve, para rooms.glsl, os lugares e as medidas da sala de circuito, a partir de CIRCUIT (sim/furniture/circuit.ts), como gym-glsl.mjs.
import * as layout from '../../src/game/scenery/rooms.ts';
import { CIRCUIT } from '../../src/sim/furniture/index.ts';

export function circuitGlsl() {
  const { tire, anchor, cube, spare, note, timer, rope, climbs } = CIRCUIT;
  // No jogo, a profundidade cresce para o fundo; no shader, z cresce para a frente
  const z = (depth) => layout.AISLE + layout.FLOOR_LIP - depth;
  const vec = (...numbers) => `vec${numbers.length}(${numbers.map((n) => n.toFixed(3)).join(', ')})`;
  return [
    ['EYE_PLACE', vec(anchor.x, anchor.y, z(anchor.depth))], ['EYE_RADIUS', anchor.radius.toFixed(3)],
    ['CUBE_PLACE', vec(cube.x, cube.half, z(cube.depth))], ['CUBE_SIZE', vec(cube.half, cube.turn)],
    ['SPARE_PLACE', vec(spare.x, z(spare.depth))], ['SPARE_SIZE', vec(tire.radius, tire.wide / 2, tire.hole, spare.lean)],
    ['NOTE_PLACE', vec(note.x, note.y, note.half)],
    ['TIMER_PLACE', vec(timer.x, timer.y)], ['TIMER_SIZE', vec(timer.halfWidth, timer.halfTall, timer.thick / 2)],
    ['CLIMB_PLACE', vec(climbs.x, climbs.y, z(climbs.depth))],
    // Meia distância entre as duas, grossura, ponteira e altura do alfinete
    ['CLIMB_SIZE', vec(climbs.apart, rope.radius, rope.tip, climbs.pin)],
  ].map(([name, value]) => `#define ${name} ${value}`).join('\n');
}
