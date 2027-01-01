import type { Room } from '../../sim/aquarium/layout.ts';
import {
  ACROSS, BEAM, beamPoint, BOLTS, boltOffset, GLOW_PATCHES, type GrowthRay, HALOS, type Point, RAY_COLORS,
} from '../mechanisms/growthRay.ts';
import { floorY } from '../scenery/rooms.ts';
import type { Color } from '../webgl/color.ts';
import { COLOR_FRAGMENT } from '../webgl/ColorMesh.ts';
import { createProgram, PROJECT, useProgram, type Program, type View } from '../webgl/gl.ts';
import { Mesh, MeshBuilder, type MeshPart } from '../webgl/Mesh.ts';

const VERTEX = `
  attribute vec3 aPoint;   // x, altura e profundidade, a partir do meio do módulo
  attribute vec4 aColor;
  uniform vec2 uPlace;     // meio do módulo e piso, no mapa
  uniform float uGlow;     // força da luz
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    gl_Position = project(vec3(uPlace.x + aPoint.x, uPlace.y - aPoint.y, aPoint.z), aPoint.z);
    vColor = vec4(aColor.rgb, aColor.a * uGlow);
  }`;

/** Formatos prontos dos relâmpagos: trocá-los depressa parece movimento, sem refazer a malha a cada quadro. */
const SHAPES = 8;

/** As luzes do canhão e o raio, em 3D. Só somam luz ao que já foi desenhado. Apagado, não custa nada. */
export class GrowthRay3D {
  private readonly program: Program;
  private readonly mesh: Mesh;
  private readonly lamp: MeshPart;
  private readonly beam: MeshPart;
  private readonly bolts: MeshPart[];

  constructor(private readonly gl: WebGLRenderingContext, private readonly rays: readonly GrowthRay[]) {
    const builder = new MeshBuilder(3);
    const { light, beam, core } = RAY_COLORS;
    const halo = ({ at: { x, y, depth }, radius, strength }: { at: Point; radius: number; strength: number }, color: Color) => {
      const middle = builder.vertex([x, y, depth], color, strength * 255);
      const sides = 24;
      // Um anel no meio do caminho: a luz cai depressa e some devagar
      for (const [part, alpha] of [[0.35, strength * 90], [1, 0]] as const) for (let i = 0; i < sides; i++) {
        const turn = (i / sides) * Math.PI * 2;
        builder.vertex([x + Math.cos(turn) * radius * part, y + Math.sin(turn) * radius * part, depth], color, alpha);
      }
      for (let i = 0; i < sides; i++) {
        const [a, b] = [middle + 1 + i, middle + 1 + ((i + 1) % sides)];
        builder.triangle(middle, a, b);
        builder.quad(a, b, b + sides, a + sides);
      }
    };
    /** Uma fita ao longo do raio, acesa no meio e apagada nas bordas. `off`: quanto cada ponto dela foge do raio. */
    const ribbon = (pieces: number, half: number, color: Color, alpha: number, off: (knot: number) => number) => {
      for (let knot = 0; knot <= pieces; knot++) {
        const { x, y, depth } = beamPoint(knot / pieces);
        const first = builder.vertexCount;
        for (const side of [-1, 0, 1]) {
          const aside = off(knot) + side * half;
          builder.vertex([x + ACROSS.x * aside, y + ACROSS.y * aside, depth], color, side ? 0 : alpha);
        }
        if (knot) for (const k of [0, 1]) builder.quad(first - 3 + k, first - 2 + k, first + 1 + k, first + k);
      }
    };
    this.lamp = builder.part(() => {
      for (const { corners, glow } of GLOW_PATCHES) {
        const [a, b, c, d] = corners.map(({ x, y, depth }) => builder.vertex([x, y, depth], light, glow * 255)) as [number, number, number, number];
        builder.quad(a, b, c, d);
      }
      halo(HALOS.cannon, light);
      halo(HALOS.lens, light);
    });
    this.beam = builder.part(() => {
      ribbon(1, BEAM.glow, beam, 210, () => 0);
      ribbon(1, BEAM.core * 1.6, core, 255, () => 0);
      halo(HALOS.chest, beam);
      halo({ ...HALOS.chest, radius: HALOS.chest.radius * 0.4 }, core);
    });
    this.bolts = Array.from({ length: SHAPES }, (_, seed) => builder.part(() => {
      for (let bolt = 0; bolt < BOLTS.count; bolt++) {
        ribbon(BOLTS.pieces, BOLTS.half * 2, [255, 120, 100], 255, (knot) => boltOffset(bolt, knot, seed) * BOLTS.reach);
      }
    }));
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aPoint', 'aColor']);
    this.mesh = new Mesh(gl, builder, [3]);
  }

  /** Vem depois dos Reds: a luz se soma a eles, e quem está na frente a esconde. */
  draw(view: View, rooms: ReadonlySet<Room>): void {
    const { gl, program: { uniforms } } = this;
    for (const { room, x, floor, power, beam, seed } of this.rays) {
      if (power === 0 || !rooms.has(room)) continue;
      useProgram(gl, this.program, view);
      this.mesh.bind();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
      gl.uniform2f(uniforms.uPlace!, x, floorY(floor));
      gl.uniform1f(uniforms.uGlow!, power);
      this.mesh.draw(this.lamp);
      if (beam > 0) {
        gl.uniform1f(uniforms.uGlow!, beam * (0.86 + 0.14 * (seed % 2)));
        this.mesh.draw(this.beam);
        this.mesh.draw(this.bolts[seed % SHAPES]);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }
}
