import type { Room } from '../../sim/aquarium/layout.ts';
import {
  CLOTH, CLOTH_SHADE, CLOTH_STRIPS, type Curtain, type Heart, HEART_OUTLINE, heartAt, HEARTS,
} from '../mechanisms/curtains.ts';
import { floorY } from '../scenery/rooms.ts';
import { hex, lit } from '../webgl/color.ts';
import { COLOR_FRAGMENT } from '../webgl/ColorMesh.ts';
import { createProgram, PROJECT, useProgram, type Program, type View } from '../webgl/gl.ts';
import { Mesh, MeshBuilder, type MeshPart } from '../webgl/Mesh.ts';

const VERTEX = `
  attribute vec3 aPoint;   // x, altura e profundidade, a partir de uPlace
  attribute vec4 aColor;
  uniform vec3 uPlace;     // x e y no mapa, e profundidade
  uniform vec2 uSize;      // quanto a peça estica de lado e de altura
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    float depth = uPlace.z + aPoint.z;
    gl_Position = project(vec3(uPlace.x + aPoint.x * uSize.x, uPlace.y - aPoint.y * uSize.y, depth), depth);
    vColor = aColor;
  }`;

/** As cortinas das camas de baixo e os corações, em 3D. O pano aberto não é desenhado: custa zero. */
export class Curtains3D {
  private readonly program: Program;
  private readonly mesh: Mesh;
  private readonly cloth: MeshPart;
  private readonly heart: MeshPart;
  /** Reaproveitado, para não criar um a cada quadro. */
  private readonly at: Heart = { x: 0, y: 0, size: 0 };

  constructor(private readonly gl: WebGLRenderingContext, private readonly curtains: readonly Curtain[]) {
    const builder = new MeshBuilder(3);
    this.cloth = builder.part(() => {
      const rows = [[0, CLOTH_SHADE.light], [CLOTH_SHADE.until, 1], [1, 1]] as const;
      for (const { from, to, color } of CLOTH_STRIPS) {
        rows.forEach(([down, light], row) => {
          const first = builder.vertex([from.x, -down, from.depth], lit(color, light));
          builder.vertex([to.x, -down, to.depth], lit(color, light));
          if (row) builder.quad(first - 2, first - 1, first + 1, first);
        });
      }
    });
    this.heart = builder.part(() => {
      const color = hex(HEARTS.color);
      const middle = builder.vertex([0, 0.15, 0], lit(color, 1.25));
      HEART_OUTLINE.forEach(([x, y]) => builder.vertex([x, y, 0], lit(color, 0.92 + y * 0.12)));
      const count = HEART_OUTLINE.length;
      for (let i = 0; i < count; i++) builder.triangle(middle, middle + 1 + i, middle + 1 + ((i + 1) % count));
    });
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aPoint', 'aColor']);
    this.mesh = new Mesh(gl, builder, [3]);
  }

  /** Desenha as cortinas que não estão abertas, e os corações, nestas salas. */
  draw(view: View, rooms: ReadonlySet<Room>): void {
    const { gl, at, program: { uniforms } } = this;
    let ready = false;
    for (const { room, x, floor, closed, hearts } of this.curtains) {
      if (closed === 0 || !rooms.has(room)) continue;
      if (!ready) {
        useProgram(gl, this.program, view);
        this.mesh.bind();
      }
      ready = true;
      const ground = floorY(floor);
      gl.uniform3f(uniforms.uPlace!, x, ground - CLOTH.top, 0);
      gl.uniform2f(uniforms.uSize!, 1, (CLOTH.top - CLOTH.bottom) * closed);
      this.mesh.draw(this.cloth);
      if (hearts === null) continue;
      for (let i = 0; i < HEARTS.count; i++) {
        if (!heartAt(at, i, hearts)) continue;
        gl.uniform3f(uniforms.uPlace!, x + at.x, ground - at.y, HEARTS.depth);
        gl.uniform2f(uniforms.uSize!, at.size, at.size);
        this.mesh.draw(this.heart);
      }
    }
  }
}
