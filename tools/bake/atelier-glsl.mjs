// Escreve, para rooms.glsl, os lugares e as medidas do ateliê, a partir de ATELIER (sim/furniture/atelier.ts). Assim a arte e o jogo leem a mesma
// fonte, sem uma lista de números em que a ordem importa.
import * as layout from '../../src/game/scenery/rooms.ts';
import { ATELIER, COSTUMES } from '../../src/sim/furniture/index.ts';

export function atelierGlsl() {
  const { tin, scissors, tomato, machine, needle, drafting, anvil, pad, costumes, spools, sketch, buttons, zipper } = ATELIER;
  // No jogo, a profundidade cresce para o fundo; no shader, z cresce para a frente
  const z = (depth) => layout.AISLE + layout.FLOOR_LIP - depth;
  const vec = (...numbers) => `vec${numbers.length}(${numbers.map((n) => n.toFixed(3)).join(', ')})`;
  const places = COSTUMES.map((name) => vec(costumes[name].x, z(costumes[name].depth)));
  /** Uma lista do shader: o tipo, o nome e um item por linha. */
  const list = (name, items) => `const vec3 ${name}[${items.length}] = vec3[](${items.join(', ')});`;
  const { scraps, threads } = ATELIER;
  return [
    ['TIN_PLACE', vec(tin.x, z(tin.depth))], ['TIN_ROUND', vec(tin.radius, tin.height)],
    ['SCISSORS_PLACE', vec(scissors.x, scissors.y, z(scissors.depth))],
    ['TOMATO_PLACE', vec(tomato.x, tin.height, z(tomato.depth))], ['TOMATO_RADIUS', tomato.radius.toFixed(2)],
    ['SEWER_PLACE', vec(machine.x, z(machine.depth))], ['SEWER_SIZE', vec(machine.halfWidth, machine.halfDepth, machine.height, machine.plate)],
    ['SEWER_HEAD', machine.head.toFixed(1)], ['NEEDLE_PLACE', vec(needle.x, z(needle.depth))],
    ['DRAFT_PLACE', vec(drafting.x, drafting.y, z(drafting.depth))], ['DRAFT_SIZE', vec(drafting.halfWidth, drafting.halfLong, drafting.lean)],
    ['DRAFT_FEET', vec(z(drafting.feet.depth), drafting.feet.half)],
    ['ANVIL_PLACE', vec(anvil.x, z(anvil.depth))], ['ANVIL_SIZE', vec(anvil.radius, anvil.spool, anvil.height)],
    ['PAD_PLACE', vec(pad.x, pad.y, z(pad.depth))], ['PAD_SIZE', vec(pad.radius, pad.lean)],
    ['SPOOLS_PLACE', vec(spools.x, ...spools.y)], ['SPOOLS_SIZE', vec(spools.gap, spools.radius, spools.height)],
    ['SKETCH_PLACE', vec(sketch.x, sketch.y, sketch.halfWidth, sketch.halfTall)],
    ['BUTTONS_PLACE', vec(buttons.x, buttons.y, buttons.gap, buttons.radius)],
    ['ZIPPER_PLACE', vec(zipper.x, zipper.y, zipper.half)],
  ].map(([name, value]) => `#define ${name} ${value}`)
    .concat(`const vec2 COSTUME_PLACES[${places.length}] = vec2[](${places.join(', ')});`, '#define COSTUME_PLACE(i) COSTUME_PLACES[i]',
      `const int SCRAPS = ${scraps.length}, THREADS = ${threads.length};`,
      list('SCRAP_AT', scraps.map((one) => vec(one.x, z(one.depth), one.turn))), list('SCRAP_SIZE', scraps.map((one) => vec(one.halfWidth, one.halfDepth, one.tint))),
      list('THREAD_AT', threads.map((one) => vec(one.x, z(one.depth), one.turn))), list('THREAD_SIZE', threads.map((one) => vec(one.half, one.wave, one.tint)))).join('\n');
}
