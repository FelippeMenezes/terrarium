// Escreve, para rooms.glsl, os lugares e as medidas da sala de cardio, a partir de CARDIO (sim/furniture/cardio.ts), como gym-glsl.mjs.
import * as layout from '../../src/game/scenery/rooms.ts';
import { CARDIO } from '../../src/sim/furniture/index.ts';

export function cardioGlsl() {
  const { treadmill, console: panel, bike, poster, medal, rope, towel, ball, mat } = CARDIO;
  // No jogo, a profundidade cresce para o fundo; no shader, z cresce para a frente
  const z = (depth) => layout.AISLE + layout.FLOOR_LIP - depth;
  const vec = (...numbers) => `vec${numbers.length}(${numbers.map((n) => n.toFixed(3)).join(', ')})`;
  return [
    ['TREAD_PLACE', vec(treadmill.x, z(treadmill.depth))], ['TREAD_SIZE', vec(treadmill.half, treadmill.radius, treadmill.belt, treadmill.roller)],
    ['TREAD_STICK', vec(treadmill.stick.half, treadmill.stick.tall, treadmill.stick.apart)],
    ['PEDO_PLACE', vec(treadmill.x + panel.x, panel.y, z(treadmill.depth))], ['PEDO_SIZE', vec(panel.halfWidth, panel.halfTall, panel.thick)],
    ['PEDO_TURN', panel.turn.toFixed(4)], ['PEDO_POST', vec(panel.post, panel.bar)],
    ['BIKE_PLACE', vec(bike.x, z(bike.depth))], ['BIKE_AXLE', vec(bike.axle, bike.hub)], ['BIKE_SADDLE', vec(bike.saddle.x, bike.saddle.y)],
    ['BIKE_GRIP', vec(bike.grip.x, bike.grip.y, bike.grip.apart)], ['BIKE_WHEEL', vec(bike.wheel.x, bike.wheel.y)],
    ['BIKE_FEET', vec(bike.feet.back, bike.feet.front, bike.feet.half, bike.feet.radius)], ['BIKE_HEAD', vec(bike.head.x, bike.head.y)],
    ['CPOSTER_PLACE', vec(poster.x, poster.y, poster.halfWidth, poster.halfTall)],
    ['MEDAL_PLACE', vec(medal.x, medal.y, medal.radius, medal.hook)], ['ROPE_PLACE', vec(rope.x, rope.y, rope.reach, rope.drop)],
    ['TOWEL_PLACE', vec(towel.x, towel.y, towel.halfWidth, towel.halfTall)],
    ['BALL_PLACE', vec(ball.x, ball.radius, z(ball.depth))],
    ['ROLL_PLACE', vec(mat.x, mat.radius, z(mat.depth))], ['ROLL_HALF', mat.half.toFixed(3)],
  ].map(([name, value]) => `#define ${name} ${value}`).join('\n');
}
