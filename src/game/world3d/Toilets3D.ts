import type { Room } from '../../sim/aquarium/layout.ts';
import { TOILET } from '../../sim/furniture/index.ts';
import { loadImage } from '../files.ts';
import { DOOR_COLUMNS, DOOR_HALF_ANGLE, DOOR_LIFT, DOOR_TRAVEL, doorRadius, TOILET_DOOR, TOILET_KNOB } from '../mechanisms/toiletDoor.ts';
import { dropAngle, dropHeight, SHOWER, TOILET_COLORS, type Toilet } from '../mechanisms/toilets.ts';
import { floorY } from '../scenery/rooms.ts';
import { type Color, hex } from '../webgl/color.ts';
import { createProgram, PROJECT, useProgram, type Program, type View } from '../webgl/gl.ts';
import { Mesh, MeshBuilder, type MeshPart } from '../webgl/Mesh.ts';
import { createTexture } from '../webgl/textures.ts';

// O banheiro em 3D: a porta e uma casca invisível, com o mesmo vão, em volta da garrafa. A garrafa é da malha da sala, que
// some da profundidade na foto da visão de longe; a casca diz, sempre, o que ela esconde. É o que Scenery3D precisa para
// pintar só a sombra de quem está dentro, como no cano do elevador.

const VERTEX = `
  attribute vec3 aPoint;   // a partir do meio da garrafa: x, altura e profundidade
  attribute vec2 aUv;
  attribute vec4 aColor;   // opacidade 0 = usa a pintura da porta
  uniform vec2 uPlace;     // meio da garrafa no mapa
  uniform vec3 uTurn;      // cosseno e seno do quanto a porta correu, e quanto saltou para fora
  varying vec2 vUv;
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    vec2 out_ = normalize(aPoint.xz);
    vec2 from = aPoint.xz + out_ * uTurn.z;
    vec2 at = vec2(from.x * uTurn.x + from.y * uTurn.y, from.y * uTurn.x - from.x * uTurn.y);
    float depth = ${TOILET.depth.toFixed(1)} + at.y;
    gl_Position = project(vec3(uPlace.x + at.x, uPlace.y - aPoint.y, depth), depth);
    // Ao correr para o lado, a porta se vira para longe da luz: a mesma conta de doorShade
    float before = .62 + .38 * max(0., -out_.y), after = .62 + .38 * max(0., -at.y / length(at));
    vUv = aUv;
    vColor = vec4(aColor.rgb * min(1., after / before), aColor.a);
  }`;
const FRAGMENT = `
  precision mediump float;
  uniform sampler2D uTexture;
  varying vec2 vUv;
  varying vec4 vColor;
  void main() {
    gl_FragColor = vec4(mix(texture2D(uTexture, vUv).rgb, vec3(1.), vColor.a) * vColor.rgb, 1.);
  }`;
/** Altura da casca: passa da cabeça de qualquer Red, e termina antes de a garrafa se estreitar. */
const SHELL_TOP = 104;

/** O que se mexe no banheiro, a porta e a água do banho, e a casca invisível que esconde quem está dentro. */
export class Toilets3D {
  private readonly program: Program;
  private readonly builder = new MeshBuilder(5);
  private readonly mesh: Mesh;
  private readonly door: MeshPart;
  /** A casca invisível em volta da garrafa. */
  private readonly shell: MeshPart;
  /** Um fio de água do banho. */
  private readonly drop: MeshPart;
  /** null: a pintura da porta ainda está chegando. */
  private texture: WebGLTexture | null = null;

  constructor(private readonly gl: WebGLRenderingContext, private readonly toilets: readonly Toilet[], onLoad: () => void) {
    const { builder } = this;
    const { radius, door: { height } } = TOILET;
    const gap = DOOR_HALF_ANGLE;
    this.door = builder.part(() => {
      this.addSheet(-gap, gap, DOOR_COLUMNS, 0, height, radius);
      this.addKnob();
    });
    this.shell = builder.part(() => {
      this.addSheet(gap, Math.PI * 2 - gap, 24, 0, SHELL_TOP, radius + 0.5);
      this.addSheet(-gap, gap, 8, height, SHELL_TOP, radius + 0.5);
    });
    this.drop = builder.part(() => {
      const color = hex(SHOWER.color);
      const [half, front] = [SHOWER.wide / 2, -radius - 0.9];
      const at = this.vertex(-half, 0, front, 0, 0, color);
      this.vertex(half, 0, front, 0, 0, color);
      this.vertex(0, SHOWER.length, front, 0, 0, color);
      builder.triangle(at, at + 1, at + 2);
    });
    this.program = createProgram(gl, VERTEX, FRAGMENT, ['aPoint', 'aUv', 'aColor']);
    this.mesh = new Mesh(gl, builder, [3, 2]);
    this.load().then(onLoad).catch((error: unknown) => {
      console.error('Não foi possível carregar a porta do banheiro', error);
    });
  }

  /** Desenha as portas dos banheiros destas salas. */
  draw(view: View, rooms: ReadonlySet<Room>): void {
    const { gl, program: { uniforms }, texture } = this;
    if (!texture) return;
    let ready = false;
    for (const { room, x, floor, open } of this.toilets) {
      if (!rooms.has(room)) continue;
      if (!ready) this.begin(view, texture);
      ready = true;
      gl.uniform2f(uniforms.uPlace!, x, floorY(floor));
      // Antes da casca: fechada, a porta fica rente à garrafa, e a casca, um pouco à frente, a esconderia nas beiradas
      this.drawPart(this.door, open * DOOR_TRAVEL, doorRadius(open) - TOILET.radius);
      gl.colorMask(false, false, false, false);
      this.drawPart(this.shell, 0, 0);
      gl.colorMask(true, true, true, true);
    }
  }

  /** A água do banho. Depois das sombras, que a escureceriam, e antes dos Reds que passam na frente. */
  drawShowers(view: View, rooms: ReadonlySet<Room>): void {
    const { gl, program: { uniforms }, texture } = this;
    if (!texture) return;
    for (const { room, x, floor, shower } of this.toilets) {
      if (shower === null || !rooms.has(room)) continue;
      this.begin(view, texture);
      for (let i = 0; i < SHOWER.drops; i++) {
        const height = dropHeight(i, shower);
        if (height === null) continue;
        gl.uniform2f(uniforms.uPlace!, x, floorY(floor) - height);
        this.drawPart(this.drop, -dropAngle(i), 0);
      }
    }
  }

  /** Prepara a placa para desenhar as peças do banheiro. */
  private begin(view: View, texture: WebGLTexture): void {
    const { gl } = this;
    useProgram(gl, this.program, view);
    this.mesh.bind();
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }

  /** `turn`: quanto a peça correu em volta da garrafa. `lift`: quanto se afastou dela. */
  private drawPart(part: MeshPart, turn: number, lift: number): void {
    this.gl.uniform3f(this.program.uniforms.uTurn!, Math.cos(turn), Math.sin(turn), lift);
    this.mesh.draw(part);
  }

  /** Baixa a pintura da porta. */
  private async load(): Promise<void> {
    const { gl } = this;
    this.texture = createTexture(gl, await loadImage(`rooms/${TOILET_DOOR.name}.webp`), gl.RGB, { mipmap: true });
  }

  /** `u` e `v`: que ponto da pintura cai ali. Com `color`, a peça tem essa cor lisa em vez da pintura. */
  private vertex(x: number, y: number, z: number, u: number, v: number, color: Color | null): number {
    return this.builder.vertex([x, y, z, u, v], color ?? [255, 255, 255], color ? 255 : 0);
  }

  /** Um pedaço de cilindro, com a pintura esticada nele. Ângulos a partir da frente da garrafa. */
  private addSheet(from: number, to: number, columns: number, low: number, high: number, radius: number): void {
    for (let i = 0; i <= columns; i++) {
      const angle = from + (i / columns) * (to - from);
      const [x, z] = [Math.sin(angle) * radius, -Math.cos(angle) * radius];
      const at = this.vertex(x, low, z, i / columns, 1, null);
      this.vertex(x, high, z, i / columns, 0, null);
      if (i < columns) this.builder.quad(at, at + 2, at + 3, at + 1);
    }
  }

  /** A cabeça de alfinete: meia bola virada para fora, na direção do ângulo dela. */
  private addKnob(): void {
    const { angle, height, radius, out } = TOILET_KNOB;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const [light, dark] = [hex(TOILET_COLORS.knob), hex(TOILET_COLORS.knobDark)];
    const place = (aside: number, up: number, away: number, color: Color) => {
      const from = TOILET.radius + away;
      return this.vertex(sin * from + cos * aside, height + up, -cos * from + sin * aside, 0, 0, color);
    };
    const top = place(0, 0, out, light);
    for (let i = 0; i <= 12; i++) {
      const [x, y] = [Math.cos((i / 12) * Math.PI * 2), Math.sin((i / 12) * Math.PI * 2)];
      const near = place(x * radius * 0.75, y * radius * 0.75, out * 0.8, y > 0 ? light : dark);
      const far = place(x * radius, y * radius, -DOOR_LIFT, dark);
      if (i === 12) continue;
      this.builder.triangle(top, near, near + 2);
      this.builder.quad(near, far, far + 2, near + 2);
    }
  }
}
