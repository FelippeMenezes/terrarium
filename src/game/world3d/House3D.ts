import { CM } from '../../sim/aquarium/map.ts';
import { HOUSE_ABOVE, HOUSE_DEPTH, HOUSE_SIDE } from '../scenery/house.ts';
import { GRAVEL_HEIGHT, MAP_HEIGHT, MAP_WIDTH } from '../scenery/rooms.ts';
import { type Color, hex } from '../webgl/color.ts';
import { ColorMesh } from '../webgl/ColorMesh.ts';
import type { View } from '../webgl/gl.ts';
import { MeshBuilder } from '../webgl/Mesh.ts';

// A casa em volta do aquário, em 3D: parede, rodapé e piso, em tamanho real
// (ver CM, em sim/aquarium/map.ts). Não usa nenhuma imagem (ver ColorMesh.ts).

type Vec3 = [number, number, number];
type Point = [x: number, y: number];

const LEFT = -HOUSE_SIDE;
const RIGHT = MAP_WIDTH + HOUSE_SIDE;
const TOP = -HOUSE_ABOVE;
const BOTTOM = MAP_HEIGHT + HOUSE_ABOVE;
/** Altura do piso da casa: o aquário fica a uns 40 cm dele. */
const GROUND = MAP_HEIGHT + GRAVEL_HEIGHT + 40 * CM;

/** Um abajur, no alto à esquerda, clareia a parede; longe dele, a sala está na penumbra. */
const LAMP: Point = [LEFT + (RIGHT - LEFT) * 0.36, TOP + 500];
const LAMP_REACH = 6400;
/** De onde vem a luz nos relevos: esquerda, de cima, da frente. */
const SUN: Vec3 = [-0.5, -0.62, -0.6];

/** Junta as peças, na ordem em que são pintadas: a de trás primeiro. */
class HouseShapes extends MeshBuilder {
  constructor() {
    super(3);
  }

  /** `normal` com y para baixo e profundidade para longe. Padrão: de frente para o vidro. */
  point([x, y]: Point, lift: number, color: Color, normal: Vec3 = [0, 0, -1], alpha = 1): number {
    const far = Math.min(1, Math.hypot(x - LAMP[0], y - LAMP[1]) / LAMP_REACH);
    const glow = 1 - far * far * (3 - 2 * far);
    const facing = Math.max(0, normal[0] * SUN[0] + normal[1] * SUN[1] + normal[2] * SUN[2]);
    const light = 0.5 + facing * 0.83;
    // Perto do abajur, luz quente; longe, azulada e fraca.
    const tint: Color = [0.5 + glow * 0.62, 0.52 + glow * 0.52, 0.6 + glow * 0.26];
    return this.vertex([x, y, HOUSE_DEPTH - lift], color.map((c, i) => c * light * tint[i]!), alpha * 255);
  }

  /** Retângulo dividido em faixas na vertical, para a luz variar suavemente. */
  panel(left: number, right: number, top: number, bottom: number, lift: number, color: Color, rows = 1, normal?: Vec3): void {
    let previous: [number, number] | null = null;
    for (let i = 0; i <= rows; i++) {
      const y = top + ((bottom - top) * i) / rows;
      const row: [number, number] = [
        this.point([left, y], lift, color, normal), this.point([right, y], lift, color, normal),
      ];
      if (previous) this.quad(previous[0], previous[1], row[1], row[0]);
      previous = row;
    }
  }
}

/** A parede da casa, atrás de tudo. */
function addWall(build: HouseShapes): void {
  /** Rodapé de 10 cm. */
  const baseboard = GROUND - 10 * CM;
  const ROWS = 16;
  for (let x = LEFT; x < RIGHT; x += 260) {
    build.panel(x, x + 130, TOP, baseboard, 0, hex('#7d9d92'), ROWS);
    build.panel(x + 130, x + 260, TOP, baseboard, 0, hex('#6c8c83'), ROWS);
    build.panel(x + 124, x + 136, TOP, baseboard, 0, hex('#b3b896'), ROWS);
  }

  // Sombra do aquário na parede. Entra bem atrás dele, porque a perspectiva a desloca.
  const dark = (x: number, y: number, alpha: number) =>
    build.point([x, y], 0, [8, 8, 16], undefined, alpha);
  for (const [inside, edge, end] of [[MAP_WIDTH / 2, -40, -260], [MAP_WIDTH / 2, MAP_WIDTH + 60, MAP_WIDTH + 420]] as const) {
    const [top, bottom] = [60, baseboard];
    const upper = [dark(inside, top, 0.55), dark(edge, top, 0.55), dark(end, top + 200, 0)] as const;
    const lower = [dark(inside, bottom, 0.55), dark(edge, bottom, 0.55), dark(end, bottom, 0)] as const;
    for (const i of [0, 1] as const) {
      build.quad(upper[i], upper[i + 1]!, lower[i + 1]!, lower[i]);
    }
  }

  // Rodapé com moldura no alto, e o piso
  const width = 2080;
  for (let x = LEFT; x < RIGHT; x += width) {
    const end = Math.min(RIGHT, x + width);
    build.panel(x, end, baseboard - 1.2 * CM, baseboard, 0, hex('#4f665f'));
    build.panel(x, end, baseboard, baseboard + 0.6 * CM, 1.5 * CM, hex('#efe7d3'), 1, [0, -0.9, -0.44]);
    build.panel(x, end, baseboard + 0.6 * CM, baseboard + 1.7 * CM, 1.5 * CM, hex('#efe7d3'));
    build.panel(x, end, baseboard + 1.7 * CM, baseboard + 2.3 * CM, 1.2 * CM, hex('#efe7d3'), 1, [0, 0.8, -0.6]);
    build.panel(x, end, baseboard + 2.3 * CM, GROUND, 1.2 * CM, hex('#e9e1cd'));
    build.panel(x, end, GROUND, BOTTOM, 1.2 * CM, hex('#6b4128'));
  }
}

/** A casa em volta do aquário: parede, rodapé e piso. */
export class House3D {
  private readonly mesh: ColorMesh;

  constructor(private readonly gl: WebGLRenderingContext) {
    const build = new HouseShapes();
    addWall(build);
    this.mesh = new ColorMesh(gl, build);
  }

  /** Fica atrás de tudo, então dispensa o teste de profundidade: vale a ordem das peças. */
  draw(view: View): void {
    const { gl } = this;
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.mesh.draw(view);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
  }
}
