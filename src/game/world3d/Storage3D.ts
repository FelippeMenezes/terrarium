import type { Room } from '../../sim/aquarium/layout.ts';
import { loadImage } from '../files.ts';
import { DRAWER, FLAP, LID, STORAGE_COLORS, STORAGE_PRINTS, type StorageUnit } from '../mechanisms/storageDoors.ts';
import { floorY } from '../scenery/rooms.ts';
import { type Color, hex, lit } from '../webgl/color.ts';
import { createProgram, PROJECT, useProgram, type Program, type View } from '../webgl/gl.ts';
import { Mesh, MeshBuilder, type MeshPart } from '../webgl/Mesh.ts';
import { createTexture } from '../webgl/textures.ts';

// O que os Reds abrem no depósito, em 3D (as contas estão em storageDoors.ts). A frente de cada peça usa a pintura tirada da
// arte da sala, já com a luz dela; o resto tem cor própria.

const VERTEX = `
  attribute vec3 aPoint;   // a partir da dobradiça (na gaveta, do meio da frente dela): x, altura e profundidade
  attribute vec2 aUv;
  attribute vec4 aColor;   // opacidade 0 = usa a pintura
  uniform vec3 uPivot;     // a dobradiça no mapa: x, altura e profundidade
  uniform vec4 uTurn;      // cosseno e seno do giro para o lado (lata) e do giro para cima (tampinha)
  uniform float uLight;
  varying vec2 vUv;
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    vec3 p = aPoint;
    p = vec3(p.x, p.y * uTurn.z - p.z * uTurn.w, p.y * uTurn.w + p.z * uTurn.z);
    p = vec3(p.x * uTurn.x - p.z * uTurn.y, p.y, p.x * uTurn.y + p.z * uTurn.x);
    float depth = uPivot.z + p.z;
    gl_Position = project(vec3(uPivot.x + p.x, uPivot.y - p.y, depth), depth);
    vUv = aUv;
    vColor = vec4(aColor.rgb * uLight, aColor.a);
  }`;
const FRAGMENT = `
  precision mediump float;
  uniform sampler2D uTexture;
  varying vec2 vUv;
  varying vec4 vColor;
  void main() {
    gl_FragColor = vec4(mix(texture2D(uTexture, vUv).rgb, vec3(1.), vColor.a) * vColor.rgb, 1.);
  }`;
/** O que sobra de luz em uma sala trancada. */
const UNLIT = 0.3;
const WHITE: Color = [255, 255, 255];
type Point = [x: number, y: number, z: number];
type Print = (typeof STORAGE_PRINTS)['tin' | 'drawer' | 'pills'];

/** A gaveta, a tampa da lata e a tampinha de cada módulo do depósito. */
export class Storage3D {
  private readonly program: Program;
  private readonly builder = new MeshBuilder(5);
  private readonly mesh: Mesh;
  private readonly parts: Record<'drawer' | 'tin' | 'pills', MeshPart>;
  /** null: a pintura ainda está chegando. */
  private texture: WebGLTexture | null = null;

  constructor(private readonly gl: WebGLRenderingContext, private readonly units: readonly StorageUnit[], onLoad: () => void) {
    const { builder } = this;
    this.parts = {
      drawer: builder.part(() => this.addDrawer()),
      tin: builder.part(() => this.addLid()),
      pills: builder.part(() => this.addFlap()),
    };
    this.program = createProgram(gl, VERTEX, FRAGMENT, ['aPoint', 'aUv', 'aColor']);
    this.mesh = new Mesh(gl, builder, [3, 2]);
    loadImage(`rooms/${STORAGE_PRINTS.name}.webp`).then((image) => {
      this.texture = createTexture(gl, image, gl.RGB, { mipmap: true });
      onLoad();
    }).catch((error: unknown) => {
      console.error('Não foi possível carregar os móveis do depósito', error);
    });
  }

  /** Desenha os móveis destas salas. */
  draw(view: View, rooms: ReadonlySet<Room>): void {
    const { gl, texture, parts, program: { uniforms } } = this;
    if (!texture) return;
    let ready = false;
    for (const { room, x, floor, open } of this.units) {
      if (!rooms.has(room)) continue;
      if (!ready) {
        useProgram(gl, this.program, view);
        this.mesh.bind();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        ready = true;
      }
      const base = floorY(floor);
      gl.uniform1f(uniforms.uLight!, room.locked ? UNLIT : 1);
      this.drawPart(parts.drawer, x + DRAWER.x, base, DRAWER.front - open.drawer * DRAWER.out, 0, 0);
      this.drawPart(parts.tin, x + LID.x, base, LID.depth, open.tin * LID.widest, 0);
      this.drawPart(parts.pills, x + FLAP.x, base - FLAP.y, FLAP.depth, 0, open.pills * FLAP.widest);
    }
  }

  /** `aside` e `up`: quanto a peça girou para o lado e para cima, em radianos. */
  private drawPart(part: MeshPart, x: number, y: number, depth: number, aside: number, up: number): void {
    const { gl, program: { uniforms } } = this;
    gl.uniform3f(uniforms.uPivot!, x, y, depth);
    gl.uniform4f(uniforms.uTurn!, Math.cos(aside), Math.sin(aside), Math.cos(up), Math.sin(up));
    this.mesh.draw(part);
  }

  /** Uma face de 4 cantos, de cor lisa. */
  private face(points: [Point, Point, Point, Point], color: Color): void {
    const [a, b, c, d] = points.map((point) => this.builder.vertex([...point, 0, 0], color)) as [number, number, number, number];
    this.builder.quad(a, b, c, d);
  }

  /** Uma face com a pintura, de frente para o vidro. */
  private printed([left, right]: [number, number], [low, high]: [number, number], z: number, [u, v, wide, tall]: Print): void {
    const [a, b, c, d] = ([[left, high, 0, 0], [right, high, 1, 0], [right, low, 1, 1], [left, low, 0, 1]] as const).map(
      ([x, y, s, t]) => this.builder.vertex([x, y, z, u + s * wide, v + t * tall], WHITE, 0),
    ) as [number, number, number, number];
    this.builder.quad(a, b, c, d);
  }

  /** A bandeja da caixa de fósforos: a frente pintada, o fundo, os lados e o puxador. */
  private addDrawer(): void {
    const { halfWidth: half, low, high, out, knob } = DRAWER;
    const [card, dark] = [hex(STORAGE_COLORS.card), hex(STORAGE_COLORS.cardDark)];
    const back = out + 6;
    const thick = 1.4;
    this.printed([-half, half], [low, high], -0.3, STORAGE_PRINTS.drawer);
    this.face([[-half, high, -0.3], [half, high, -0.3], [half, high, thick], [-half, high, thick]], card);
    this.face([[-half, low, thick], [half, low, thick], [half, high, thick], [-half, high, thick]], lit(card, 0.7));
    this.face([[-half, low + 0.8, 0], [half, low + 0.8, 0], [half, low + 0.8, back], [-half, low + 0.8, back]], dark);
    this.face([[-half, low, 0], [half, low, 0], [half, low, back], [-half, low, back]], lit(dark, 0.6));
    for (const side of [-1, 1]) {
      const [outer, inner] = [side * half, side * (half - thick)];
      this.face([[outer, low, 0], [outer, low, back], [outer, high, back], [outer, high, 0]], lit(card, 0.8));
      this.face([[inner, low, 0], [inner, low, back], [inner, high, back], [inner, high, 0]], lit(card, 0.62));
      this.face([[outer, high, 0], [outer, high, back], [inner, high, back], [inner, high, 0]], card);
    }
    // A cabeça de percevejo, em dois anéis
    const { builder } = this;
    const [gold, light] = [hex(STORAGE_COLORS.knob), hex(STORAGE_COLORS.knobLight)];
    const middle = (low + high) / 2;
    const top = builder.vertex([0, middle, -knob.long - 0.3, 0, 0], light);
    for (let i = 0; i <= 14; i++) {
      const [x, y] = [Math.cos((i / 14) * Math.PI * 2), Math.sin((i / 14) * Math.PI * 2)];
      const near = builder.vertex([x * knob.radius * 0.8, middle + y * knob.radius * 0.8, -knob.long, 0, 0], lit(gold, 1 + y * 0.12));
      builder.vertex([x * knob.radius, middle + y * knob.radius, -0.3, 0, 0], lit(gold, 0.68 + y * 0.12));
      if (i === 14) continue;
      builder.triangle(top, near, near + 2);
      builder.quad(near, near + 1, near + 3, near + 2);
    }
  }

  /** A tampa da lata: a frente pintada, o lado de dentro de metal, mais fundo que a borda, e a beirada. */
  private addLid(): void {
    const { width, height, thick, round } = LID;
    const { builder } = this;
    const [metal, dark] = [hex(STORAGE_COLORS.metal), hex(STORAGE_COLORS.metalDark)];
    const [u, v, wide, tall] = STORAGE_PRINTS.tin;
    /** O contorno, com as quinas redondas e recuado este tanto. */
    const outline = (inset: number) => [[-round, height - round, 0], [round - width, height - round, 1], [round - width, round, 2], [-round, round, 3]]
      .flatMap(([x, y, quarter]) => Array.from({ length: 6 }, (_, i): [number, number] => {
        const angle = (quarter! + i / 5) * (Math.PI / 2);
        return [x! + Math.cos(angle) * (round - inset), y! + Math.sin(angle) * (round - inset)];
      }));
    const [edge, inner] = [outline(0), outline(2)];
    const count = edge.length;
    /** Preenche um contorno, a partir do meio. */
    const fan = (points: [number, number][], vertex: (x: number, y: number) => number) => {
      const middle = vertex(-width / 2, height / 2);
      const first = builder.vertexCount;
      for (const [x, y] of points) vertex(x, y);
      for (let i = 0; i < count; i++) builder.triangle(middle, first + i, first + ((i + 1) % count));
    };
    fan(edge, (x, y) => builder.vertex([x, y, -thick, u + (1 + x / width) * wide, v + (1 - y / height) * tall], WHITE, 0));
    fan(inner, (x, y) => builder.vertex([x, y, -1.4, 0, 0], dark));
    /** Liga dois contornos: a beirada de fora, a borda e o degrau de dentro. */
    const band = (a: [number, number][], za: number, b: [number, number][], zb: number, color: Color) => {
      for (let i = 0; i < count; i++) {
        const next = (i + 1) % count;
        this.face([[...a[i]!, za], [...a[next]!, za], [...b[next]!, zb], [...b[i]!, zb]], color);
      }
    };
    band(edge, -thick, edge, 0, lit(metal, 0.85));
    band(edge, 0, inner, 0, metal);
    band(inner, 0, inner, -1.4, lit(dark, 0.8));
  }

  /** A tampinha: a frente com a letra e o plástico liso dos outros lados. */
  private addFlap(): void {
    const { halfWidth: half, long, thick } = FLAP;
    const color = hex(STORAGE_COLORS.flap);
    this.printed([-half, half], [-long, 0], -0.25, STORAGE_PRINTS.pills);
    const back = thick;
    this.face([[-half, 0, back], [half, 0, back], [half, -long, back], [-half, -long, back]], lit(color, 0.62));
    this.face([[-half, -long, -0.25], [half, -long, -0.25], [half, -long, back], [-half, -long, back]], lit(color, 1.12));
    for (const x of [-half, half]) this.face([[x, 0, -0.25], [x, -long, -0.25], [x, -long, back], [x, 0, back]], lit(color, 0.8));
  }
}
