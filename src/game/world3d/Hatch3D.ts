import { HATCH } from '../../sim/furniture/index.ts';
import { DAYLIGHT, type HatchLid, LID, LID_RADIUS, lidAt, MOUTH } from '../mechanisms/hatch.ts';
import { FLOOR_HEIGHT, floorY, WALL_WIDTH } from '../scenery/rooms.ts';
import { type Color, hex, lit } from '../webgl/color.ts';
import { COLOR_FRAGMENT } from '../webgl/ColorMesh.ts';
import { createProgram, PROJECT, useProgram, type Program, type View } from '../webgl/gl.ts';
import { Mesh, MeshBuilder, type MeshPart } from '../webgl/Mesh.ts';

// A tampa da sala de entrada, a boca de vidro em que ela se enrosca e a claridade que aparece atrás. O buraco na parede já
// vem na malha da sala (tools/bake); o movimento está em mechanisms/hatch.ts.

const VERTEX = `
  attribute vec3 aPoint;   // x; e, a partir do meio da tampa, altura e profundidade
  attribute vec4 aColor;   // opacidade 0 = metal, que brilha
  uniform vec3 uPlace;     // no mapa: x, altura do meio da tampa e profundidade
  uniform vec2 uTurn;      // cosseno e seno do giro
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    vec2 at = vec2(aPoint.y * uTurn.x + aPoint.z * uTurn.y, aPoint.z * uTurn.x - aPoint.y * uTurn.y);
    float depth = uPlace.z + at.y;
    gl_Position = project(vec3(uPlace.x + aPoint.x, uPlace.y - at.x, depth), depth);
    // O reflexo do metal escovado fica parado enquanto a tampa gira: depende de onde o ponto está agora
    float shine = dot(at / max(length(at), .01), vec2(.8, -.6));
    float light = .82 + .5 * pow(abs(shine), 5.);
    vColor = vec4(aColor.rgb * mix(light, 1., aColor.a), 1.);
  }`;

const SIDES = 48;
/** Distância entre uma mancha da tampa e a de baixo: o bastante para a placa saber qual está na frente. */
const LAYER = 0.035;
/** Grossura da lata. */
const THICK = 6;
/** A claridade não chega ao vidro da frente do aquário, senão apareceria por cima dele. */
const BEHIND_GLASS = 8 - HATCH.depth;

/** As três peças. */
class HatchShapes extends MeshBuilder {
  constructor() {
    super(3);
  }

  /** Um anel de pontos em volta do meio. `light`: a claridade em cada ângulo. */
  private ring(x: number, radius: number, color: Color, light: (up: number) => number, alpha = 255): number {
    const first = this.vertexCount;
    for (let i = 0; i < SIDES; i++) {
      const angle = (i / SIDES) * Math.PI * 2;
      this.vertex([x, Math.sin(angle) * radius, Math.cos(angle) * radius], lit(color, light(Math.sin(angle))), alpha);
    }
    return first;
  }

  private join(a: number, b: number): void {
    for (let i = 0; i < SIDES; i++) {
      const next = (i + 1) % SIDES;
      this.quad(a + i, a + next, b + next, b + i);
    }
  }

  /** A claridade: maior que a boca, para não se ver o fim dela por nenhum lado, e cortada junto ao vidro da frente. */
  daylight(): void {
    const around = (radius: number, color: string): number => {
      const first = this.vertexCount;
      for (let i = 0; i < SIDES; i++) {
        const angle = (i / SIDES) * Math.PI * 2;
        const [up, aside] = [Math.sin(angle) * radius, Math.cos(angle) * radius];
        this.vertex([DAYLIGHT.x, Math.max(-HATCH.radius, up), Math.max(BEHIND_GLASS, aside)], hex(color));
      }
      return first;
    };
    const middle = around(HATCH.radius * 0.6, DAYLIGHT.middle);
    const edge = around(HATCH.radius * 1.7, DAYLIGHT.edge);
    const center = this.vertex([DAYLIGHT.x, 0, 0], hex(DAYLIGHT.middle));
    for (let i = 0; i < SIDES; i++) this.triangle(center, middle + i, middle + ((i + 1) % SIDES));
    this.join(middle, edge);
  }

  /** O gargalo: por fora, a borda polida, e por dentro, a rosca. */
  mouth(): void {
    const outer = HATCH.radius + HATCH.neck;
    const glass = hex('#8fcfcb');
    const above = (up: number) => 0.72 + 0.32 * up;
    this.join(this.ring(WALL_WIDTH, outer, hex('#4f9698'), above), this.ring(MOUTH.from - 2, outer, glass, above));
    this.join(this.ring(MOUTH.from - 2, outer, hex('#e9fffb'), above), this.ring(MOUTH.from, outer - 2, hex('#e9fffb'), above));
    this.join(this.ring(MOUTH.from, outer - 2, glass, () => 0.95), this.ring(MOUTH.from, HATCH.radius, hex('#d6f5f1'), () => 1));
    // Por dentro, a luz vem de fora: quanto mais perto da claridade, mais claro. Os fios da rosca são riscos claros
    const threads = 3;
    const step = (MOUTH.from - MOUTH.to) / threads;
    for (let i = 0; i < threads; i++) {
      const x = MOUTH.from - i * step;
      const inside = (up: number) => 0.62 + 0.09 * i - 0.14 * up;
      this.join(this.ring(x, HATCH.radius, hex('#5fa9ab'), inside), this.ring(x - step * 0.7, HATCH.radius, glass, inside));
      this.join(this.ring(x - step * 0.7, HATCH.radius, hex('#e9fffb'), inside), this.ring(x - step, HATCH.radius, glass, inside));
    }
  }

  /** A face que se vê de dentro, mancha sobre mancha, e a beirada da lata. */
  lid(): void {
    LID.forEach(({ color, points, metal }, layer) => {
      const [first, ...others] = points.map(([aside, up]) =>
        this.vertex([layer * LAYER, up, aside], hex(color), metal ? 0 : 255));
      for (let i = 1; i < others.length; i++) this.triangle(first!, others[i - 1]!, others[i]!);
    });
    const metal = hex('#a67c2c');
    this.join(this.ring(0, LID_RADIUS, metal, () => 1, 0), this.ring(-THICK, LID_RADIUS, metal, () => 0.6, 0));
  }
}

/** Desenha a entrada dos Reds em 3D. */
export class Hatch3D {
  private readonly program: Program;
  private readonly mesh: Mesh;
  private readonly parts: Record<'daylight' | 'mouth' | 'lid', MeshPart>;

  constructor(private readonly gl: WebGLRenderingContext, private readonly lid: HatchLid) {
    const shapes = new HatchShapes();
    this.parts = {
      daylight: shapes.part(() => shapes.daylight()),
      mouth: shapes.part(() => shapes.mouth()),
      lid: shapes.part(() => shapes.lid()),
    };
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aPoint', 'aColor']);
    this.mesh = new Mesh(gl, shapes, [3]);
  }

  draw(view: View): void {
    const { gl, parts, mesh, lid: { place, open } } = this;
    if (!place) return;
    const { left, floor } = place;
    // Da esquerda dela não se vê o lado de dentro da parede, e a claridade apareceria fora do aquário
    if (view.x <= left + MOUTH.from || view.x - view.width / 2 > left + HATCH.radius * 2) return;
    if (Math.abs((floor + 0.5) * FLOOR_HEIGHT - view.y) > (view.height + FLOOR_HEIGHT) / 2) return;
    useProgram(gl, this.program, view);
    mesh.bind();
    const { x, angle, up } = lidAt(open);
    if (open > 0) {
      this.place(left, floor, 0, 0);
      mesh.draw(parts.daylight);
    }
    this.place(left, floor, 0, 0);
    mesh.draw(parts.mouth);
    if (open < 1) {
      this.place(left + x, floor, up, angle);
      mesh.draw(parts.lid);
    }
  }

  private place(x: number, floor: number, up: number, angle: number): void {
    const { gl, program: { uniforms } } = this;
    // O meio da boca fica à altura do raio dela
    gl.uniform3f(uniforms.uPlace!, x, floorY(floor) - HATCH.radius - up, HATCH.depth);
    gl.uniform2f(uniforms.uTurn!, Math.cos(angle), Math.sin(angle));
  }
}
