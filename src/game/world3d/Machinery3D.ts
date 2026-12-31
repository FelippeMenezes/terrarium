import type { Room } from '../../sim/aquarium/layout.ts';
import { PINION_HEIGHT, STATION, WHEEL_AXLE } from '../../sim/furniture/index.ts';
import { doorPoint } from '../mechanisms/fridgeDoor.ts';
import type { Machinery } from '../mechanisms/Machinery.ts';
import { pinionAngle } from '../mechanisms/wheels.ts';
import { floorY } from '../scenery/rooms.ts';
import { COLOR_FRAGMENT } from '../webgl/ColorMesh.ts';
import { createProgram, PROJECT, useProgram, type Program, type View } from '../webgl/gl.ts';
import { Mesh, type MeshPart } from '../webgl/Mesh.ts';
import { MachineShapes } from './MachineShapes.ts';

// O que se mexe nas salas de trabalho, em 3D: rodas de hamster com as engrenagens, volantes dos registros, portas das
// geladeiras e jatos dos bebedouros. O que fica parado (suporte, motores, canos...) faz parte da malha da sala
// (tools/bake).

const VERTEX = `
  attribute vec3 aPoint;   // a partir do eixo: x, altura e profundidade no mapa
  attribute vec3 aNormal;
  attribute vec4 aColor;
  uniform vec2 uPlace;     // eixo no mapa
  uniform vec2 uTurn;      // cosseno e seno do giro
  uniform vec3 uSwing;     // giro de porta: cosseno, seno e a profundidade da dobradiça. Nas outras peças, 1, 0, 0
  uniform float uLight;
  varying vec4 vColor;
  ${PROJECT}
  vec2 turn(vec2 v) { return vec2(v.x * uTurn.x - v.y * uTurn.y, v.x * uTurn.y + v.y * uTurn.x); }
  vec2 swing(vec2 v) { return vec2(v.x * uSwing.x + v.y * uSwing.y, v.y * uSwing.x - v.x * uSwing.y); }
  void main() {
    vec2 at = turn(aPoint.xy), n = turn(aNormal.xy);
    vec2 hung = swing(vec2(at.x, aPoint.z)), facing = swing(vec2(n.x, aNormal.z));
    float depth = uSwing.z + hung.y;
    gl_Position = project(vec3(uPlace.x + hung.x, uPlace.y - at.y, depth), depth);
    // A luz não gira com a roda: vem da LED, de cima e da frente, e um pouco volta do piso
    float light = .42 + .5 * max(0., n.y * .8 - facing.y * .6) + .1 * max(0., -n.y);
    float shine = pow(max(0., n.y * .55 - facing.y * .83), 14.) * .5;
    vColor = vec4((aColor.rgb * light + shine) * uLight, 1.);
  }`;
/** O que sobra de luz em uma sala trancada. */
const UNLIT = 0.3;

/** Desenha em 3D tudo o que se mexe nas salas de energia, água e cozinha. */
export class Machinery3D {
  private readonly program: Program;
  private readonly mesh: Mesh;
  /** Um molde de cada peça, desenhado uma vez para cada lugar em que ela aparece. */
  private readonly parts: Record<'wheel' | 'pinion' | 'valve' | 'door' | 'jet', MeshPart>;

  constructor(private readonly gl: WebGLRenderingContext, private readonly machinery: Machinery) {
    const shapes = new MachineShapes();
    this.parts = {
      wheel: shapes.part(() => shapes.wheel()),
      pinion: shapes.part(() => shapes.pinion()),
      valve: shapes.part(() => shapes.valve()),
      door: shapes.part(() => shapes.fridgeDoor()),
      jet: shapes.part(() => shapes.jet()),
    };
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aPoint', 'aNormal', 'aColor']);
    this.mesh = new Mesh(gl, shapes, [3, 3]);
  }

  /** `rooms`: as salas que aparecem na tela. */
  draw(view: View, rooms: ReadonlySet<Room>): void {
    const { gl, parts, machinery, program: { uniforms } } = this;
    useProgram(gl, this.program, view);
    this.mesh.bind();
    const light = (room: Room, power: number) => gl.uniform1f(uniforms.uLight!, room.locked ? UNLIT : power);

    // Nada disto é porta: não balança em dobradiça nenhuma
    gl.uniform3f(uniforms.uSwing!, 1, 0, 0);
    for (const wheel of machinery.wheels) {
      const { room, x, floor, angle } = wheel;
      if (!rooms.has(room)) continue;
      light(room, 1);
      this.drawPart(parts.wheel, x, floorY(floor) - WHEEL_AXLE, angle);
      this.drawPart(parts.pinion, x, floorY(floor) - PINION_HEIGHT, pinionAngle(wheel));
    }
    for (const { room, x, floor, angle } of machinery.valves) {
      if (!rooms.has(room)) continue;
      light(room, 1);
      this.drawPart(parts.valve, x, floorY(floor) - STATION.valve.height, angle);
    }
    for (const { room, x, floor, flowing } of machinery.fountains) {
      if (!flowing || !rooms.has(room)) continue;
      light(room, 1.3);
      this.drawPart(parts.jet, x, floorY(floor), 0);
    }

    for (const door of machinery.fridges) {
      const { room, floor, angle } = door;
      if (!rooms.has(room)) continue;
      const { x, depth } = doorPoint(door, 0, 0);
      // De frente para o vidro, como as engrenagens, ficaria apagada
      light(room, 1.25);
      gl.uniform3f(uniforms.uSwing!, Math.cos(angle), Math.sin(angle), depth);
      this.drawPart(parts.door, x, floorY(floor), 0);
    }
  }

  /** `x` e `y`: onde fica o eixo da peça, no mapa. `angle`: quanto ela girou em volta dele. */
  private drawPart(part: MeshPart, x: number, y: number, angle: number): void {
    const { gl, program: { uniforms } } = this;
    gl.uniform2f(uniforms.uPlace!, x, y);
    gl.uniform2f(uniforms.uTurn!, Math.cos(angle), Math.sin(angle));
    this.mesh.draw(part);
  }
}
