import type { Door, Layout, Room } from '../../sim/aquarium/layout.ts';
import { isAllGlass } from '../../sim/furniture/index.ts';
import type { Activity } from '../../sim/types.ts';
import type { Doors } from '../mechanisms/Doors.ts';
import { HALL_DOOR_LIGHT, isHall } from '../scenery/glassHall.ts';
import { isUnlit } from '../scenery/roomLights.ts';
import { FLOOR_HEIGHT, floorY, SHAFT_WIDTH, WALL_WIDTH } from '../scenery/rooms.ts';
import type { Color } from '../webgl/color.ts';
import { COLOR_FRAGMENT } from '../webgl/ColorMesh.ts';
import { createProgram, PROJECT, useProgram, type Program, type View } from '../webgl/gl.ts';
import { Mesh, type MeshPart } from '../webgl/Mesh.ts';
import { WallShapes } from './WallShapes.ts';

// Desenha as paredes entre as salas e o vão do elevador, com as portas de correr. A forma está em WallShapes.ts.

const VERTEX = `
  attribute vec3 aPoint;
  attribute float aSlide;  // quanto recua com a porta aberta
  attribute vec4 aColor;   // opacidade 0 = luz própria, que não recebe o tom da sala
  uniform vec3 uPlace;     // meio do vão, altura do piso e espelhamento (-1 ou 1)
  uniform float uOpen;
  uniform vec3 uTint;      // só o vão do elevador não é escurecido em uma sala trancada
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    float depth = aPoint.z + aSlide * uOpen;
    gl_Position = project(vec3(uPlace.x + aPoint.x * uPlace.z, uPlace.y - aPoint.y, depth), depth);
    vColor = vec4(aColor.rgb * mix(vec3(1), uTint, aColor.a), 1.);
  }`;

/** Tom da luz de cada ambiente, de 0 a 1 por cor, que chega à porta dele. */
const TINT: Record<Activity, Color> = {
  bedroom: [0.7, 0.74, 0.96],
  eat: [1, 0.93, 0.82],
  cook: [1, 0.93, 0.82],
  idle: [0.9, 0.86, 0.8],
  generate: [0.9, 0.86, 0.8],
  glass: [1, 1, 1],
  entrance: [1, 1, 1],
  storage: [0.9, 0.86, 0.8],
  clinic: [0.92, 0.96, 0.96],
  lab: [0.86, 0.92, 0.98],
  radar: [0.78, 0.9, 0.84],
  factory: [0.9, 0.93, 0.96],
  atelier: [0.94, 0.92, 0.88],
  gym: [0.92, 0.92, 0.94],
  range: [0.94, 0.92, 0.9],
  cardio: [0.94, 0.94, 0.9],
  circuit: [0.96, 0.88, 0.82],
  water: [0.86, 0.92, 0.95],
  drink: [0.86, 0.92, 0.95],
  toilet: [0.86, 0.92, 0.95],
};

/** Quanto da luz sobra na porta de uma sala trancada, que fica apagada. */
const UNLIT: Color = [0.4, 0.43, 0.52];

/** Os trechos da malha, para desenhar cada um na sua vez. */
interface Parts {
  /** Metade do vão do elevador. */
  niche: MeshPart;
  board: MeshPart;
  hole: MeshPart;
  door: MeshPart;
  /** O batente do lado da sala: de madeira, ou de vidro na sala de vidro. */
  frames: Record<'board' | 'glass', MeshPart>;
  lamps: Record<'free' | 'locked', MeshPart>;
  shell: MeshPart;
  /** O mesmo, com o buraco redondo da tampa da entrada no lugar da porta. */
  hatchShell: MeshPart;
  /** A frente da laje embaixo de uma sala: esconde os pés de quem está no fundo dela, vista de baixo. */
  edge: MeshPart;
  /** A profundidade do piso e do teto de cada lado da porta: diante de um elevador, ficam no vidro. */
  levels: Record<'room' | 'elevator', MeshPart>;
}

/** As paredes entre as salas e as portas delas. */
export class Walls3D {
  private readonly program: Program;
  private readonly mesh: Mesh;
  private readonly parts: Parts;

  constructor(
    private readonly gl: WebGLRenderingContext, private readonly layout: Layout, private readonly doors: Doors,
  ) {
    const shapes = new WallShapes();
    this.parts = {
      niche: shapes.part(() => shapes.niche()),
      board: shapes.part(() => shapes.board()),
      hole: shapes.part(() => shapes.hole()),
      door: shapes.part(() => shapes.door()),
      frames: {
        board: shapes.part(() => shapes.roomFrame('board')),
        glass: shapes.part(() => shapes.roomFrame('glass')),
      },
      lamps: {
        free: shapes.part(() => shapes.lamp('#7dff8a')),
        locked: shapes.part(() => shapes.lamp('#ff4a38')),
      },
      shell: shapes.part(() => shapes.shell('door')),
      hatchShell: shapes.part(() => shapes.shell('hatch')),
      edge: shapes.part(() => shapes.edge()),
      levels: {
        room: shapes.part(() => shapes.levels('room')),
        elevator: shapes.part(() => shapes.levels('elevator')),
      },
    };
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aPoint', 'aSlide', 'aColor']);
    this.mesh = new Mesh(gl, shapes, [3, 1]);
  }

  /** O vão, a porta, o batente e a luzinha de cada parede. */
  draw(view: View): void {
    const { gl, mesh, parts, program: { uniforms } } = this;
    this.each(view, ({ leadsTo, locked, room, floor }, shaft) => {
      // Ali quem desenha é o Hatch3D
      if (leadsTo === 'outside') return;
      if (leadsTo === 'elevator') {
        if (floor > 0 && !this.layout.elevatorAt(shaft, floor - 1)) this.cut();
        mesh.draw(parts.niche);
        if (!this.layout.elevatorAt(shaft, floor + 1)) mesh.draw(parts.board);
      }
      if (isUnlit(room)) gl.uniform3f(uniforms.uTint!, ...UNLIT);
      else if (isHall(room)) gl.uniform3f(uniforms.uTint!, ...HALL_DOOR_LIGHT);
      mesh.draw(parts.door);
      mesh.draw(isAllGlass(room.activity) ? parts.frames.glass : parts.frames.board);
      mesh.draw(locked ? parts.lamps.locked : parts.lamps.free);
    });
  }

  /**
   * Se há uma sala em cima do elevador, a tábua do piso dela passa pelo teto dele, na mesma malha. Isto
   * a apaga ali, na cor e na profundidade, para o vão e o cano aparecerem.
   */
  private cut(): void {
    const { gl, mesh, parts } = this;
    gl.depthRange(1, 1);
    gl.depthFunc(gl.ALWAYS);
    mesh.draw(parts.hole);
    gl.depthFunc(gl.LEQUAL);
    gl.depthRange(0, 1);
  }

  /**
   * A foto da visão de longe não guarda a profundidade. Isto a devolve para as paredes e
   * lajes, senão o cano, a porta do banheiro e os Reds apareceriam na frente delas.
   */
  drawDepth(view: View, rooms: ReadonlySet<Room>): void {
    const { gl, mesh, parts, program: { uniforms } } = this;
    gl.colorMask(false, false, false, false);
    this.each(view, ({ leadsTo }) => {
      mesh.draw(leadsTo === 'outside' ? parts.hatchShell : parts.shell);
      mesh.draw(parts.levels[leadsTo === 'elevator' ? 'elevator' : 'room']);
    });
    for (const { left, width, floor } of rooms) {
      // O andar -1 é a tábua em cima do primeiro
      for (let level = floor === 0 ? -1 : floor; level <= floor; level++) {
        gl.uniform3f(uniforms.uPlace!, left + WALL_WIDTH, floorY(level), width - WALL_WIDTH * 2);
        mesh.draw(parts.edge);
      }
    }
    gl.colorMask(true, true, true, true);
  }

  /** `shaft`: o meio do vão do elevador, exista ele ou não. */
  private each(view: View, draw: (door: Door, shaft: number) => void): void {
    const { gl, program: { uniforms } } = this;
    useProgram(gl, this.program, view);
    this.mesh.bind();
    this.layout.doors.forEach((door, index) => {
      const { room, side, x, floor } = door;
      if (Math.abs(x - view.x) > view.width / 2 + SHAFT_WIDTH * 1.5) return;
      if (Math.abs((floor + 0.5) * FLOOR_HEIGHT - view.y) > (view.height + FLOOR_HEIGHT) / 2) return;
      // O molde é o da parede esquerda de uma sala; a direita é ele espelhado.
      const mirror = side ? -1 : 1;
      const shaft = x - mirror * (SHAFT_WIDTH + WALL_WIDTH) / 2;
      gl.uniform3f(uniforms.uPlace!, shaft, floorY(floor), mirror);
      gl.uniform1f(uniforms.uOpen!, this.doors.openness(index));
      gl.uniform3f(uniforms.uTint!, ...TINT[room.activity]);
      draw(door, shaft);
    });
  }
}
