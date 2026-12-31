import { CHANGE } from '../../sim/residents/changing.ts';
import type { Food } from '../../sim/residents/food.ts';
import type { Look, Personality } from '../../sim/types.ts';
import { jumpHeight } from '../mechanisms/closetVisit.ts';
import {
  CHARACTER_SCALE, type Clip, CLIPS, FRAME_COUNT, FRAME_HEIGHT, frameTime, FRAME_WIDTH, GROUND, isLying, lieLift,
  SHEET_COLUMNS, SIDE_FROM, TILT,
} from '../residents/characters.ts';
import { figureOf, FIGURES, footSize, solve, WORK_YAW } from '../residents/poses/index.ts';
import { type Posed, ResidentModels } from '../residents/ResidentModels.ts';
import { BONES, POSE_SIZE, restingPan, restJoints, toBones } from '../residents/skeleton.ts';
import type { View } from '../webgl/gl.ts';

// O estúdio fotografa um Red já vestido, em todas as poses, com os mesmos modelos do modo 3D. É
// assim que o modo sem placa de vídeo acompanha qualquer roupa nova: fotos prontas de cada
// combinação de corpo, rosto, cabelo e roupa seriam milhares de arquivos.
//
// O Chrome sabe imitar o WebGL no processador. É lento demais para o jogo inteiro, mas serve bem
// para fotos pequenas, tiradas uma vez só.

/** Cada foto sai com o dobro do tamanho e é reduzida: é o que deixa as bordas lisas. */
const OVERSIZE = 2;
/** Tão longe que a perspectiva some. */
const VIEW: View = {
  x: 0, y: (FRAME_HEIGHT / 2 - GROUND) * CHARACTER_SCALE,
  width: FRAME_WIDTH * CHARACTER_SCALE, height: FRAME_HEIGHT * CHARACTER_SCALE, distance: 20000,
};

/** Luz ambiente e três lâmpadas, direção e cor: principal quente, frente fria e contorno. */
const LIGHT = new Float32Array([
  0.3, 0.32, 0.38,
  -0.42, 0.64, 0.64, 0.5, 0.46, 0.4,
  0.74, 0.1, 0.66, 0.12, 0.14, 0.18,
  0.72, 0.4, -0.56, 0.14, 0.14, 0.16,
]);

/** O que uma foto mostra. Contorno e silhueta usam a versão 'plain', sem sombra. */
export type Shot = 'full' | 'plain';

/** Quadros de todas as animações, na ordem da folha. */
const FRAMES = (Object.keys(CLIPS) as Clip[]).flatMap((clip) => (
  Array.from({ length: CLIPS[clip].length }, (_, i) => {
    // Deitar de ladinho só tem os quadros que diferem de deitar de costas.
    const index = clip === 'lieSide' ? SIDE_FROM + i : i;
    const lift = isLying(clip) ? lieLift(index / (CLIPS.lie.length - 1)) : 0;
    const time = clip === 'lieSide' ? index / CLIPS.lie.length : frameTime(clip, index);
    // No ar, a sombra subiria junto com os pés: melhor sem ela
    const grounded = lift === 0 && !(clip === 'change' && jumpHeight(time * CHANGE.seconds) > 0);
    return { clip, time, lift, grounded };
  })
));

/** Gira os ossos para a câmera ver o Red um pouco de cima. */
export function tilt(pose: Float32Array): void {
  const [cos, sin] = [Math.cos(TILT), Math.sin(TILT)];
  for (let bone = 0; bone < BONES.length; bone++) {
    for (let i = 0; i < 4; i++) {
      const at = bone * 12 + i;
      const [y, z] = [pose[at + 4]!, pose[at + 8]!];
      pose[at + 4] = y * cos - z * sin;
      pose[at + 8] = y * sin + z * cos;
    }
  }
}

/** Um WebGL pequeno e escondido, que só tira fotos. */
export class PhotoStudio {
  private readonly models: ResidentModels;

  private constructor(private readonly gl: WebGLRenderingContext, private readonly canvas: HTMLCanvasElement) {
    this.models = new ResidentModels(gl, () => undefined);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.SCISSOR_TEST);
  }

  /** null = nem o WebGL imitado existe neste navegador. */
  static open(): PhotoStudio | null {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(VIEW.width * OVERSIZE) * SHEET_COLUMNS;
    canvas.height = Math.round(VIEW.height * OVERSIZE);
    const gl = canvas.getContext('webgl', { antialias: false });
    return gl && new PhotoStudio(gl, canvas);
  }

  /** Uma comida sozinha, no meio de um quadro igual aos dos Reds. */
  photographFood(food: Food, cooked: boolean): Promise<HTMLCanvasElement> {
    const pose = new Float32Array(POSE_SIZE);
    // Todos os ossos no lugar, virados um pouco para a comida mostrar um lado
    for (let bone = 0; bone < BONES.length; bone++) {
      pose.set([Math.cos(0.5), 0, Math.sin(0.5), 0, 0, 1, 0, 0, -Math.sin(0.5), 0, Math.cos(0.5), 0], bone * 12);
    }
    tilt(pose);
    for (let bone = 0; bone < BONES.length; bone++) pose[bone * 12 + 7]! += GROUND - FRAME_HEIGHT / 2;
    return this.still(() => this.models.drawFood(food, cooked, pose, LIGHT));
  }

  /** A frigideira na chapa, no quadro de quem estaria cozinhando ali. */
  photographPan(): Promise<HTMLCanvasElement> {
    const pose = restingPan(WORK_YAW.cook);
    tilt(pose);
    return this.still(() => this.models.drawPan({ x: 0, y: 0, depth: 0, yaw: 0, pose, light: LIGHT }, false));
  }

  /** Uma foto só, do que `draw` desenhar. */
  private async still(draw: () => void): Promise<HTMLCanvasElement> {
    await this.models.wardrobe.readyNaked();
    const { gl, models, canvas } = this;
    const [width, height] = [canvas.width / SHEET_COLUMNS, canvas.height];
    gl.viewport(0, 0, width, height);
    gl.scissor(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    models.begin(VIEW, 'solid');
    draw();
    const photo = document.createElement('canvas');
    photo.width = Math.round(VIEW.width);
    photo.height = Math.round(VIEW.height);
    const context = photo.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(canvas, 0, 0, width, height, 0, 0, photo.width, photo.height);
    return photo;
  }

  /** Uma folha com todos os quadros, em pixels de mapa: 1 unidade do Red = CHARACTER_SCALE. */
  async photograph(look: Look, personality: Personality, shot: Shot): Promise<HTMLCanvasElement> {
    await this.models.wardrobe.ready(look.outfit);
    const { gl, models, canvas } = this;
    const frame = { width: canvas.width / SHEET_COLUMNS, height: canvas.height };
    const cell = { width: Math.round(VIEW.width), height: Math.round(VIEW.height) };
    const sheet = document.createElement('canvas');
    sheet.width = cell.width * SHEET_COLUMNS;
    sheet.height = cell.height * Math.ceil(FRAME_COUNT / SHEET_COLUMNS);
    const context = sheet.getContext('2d', { willReadFrequently: true })!;
    context.imageSmoothingQuality = 'high';

    const figure = figureOf(look);
    const [rest, size] = [restJoints(FIGURES[figure]), footSize(FIGURES[figure])];
    for (let first = 0; first < FRAME_COUNT; first += SHEET_COLUMNS) {
      // Uma fileira por vez: um canvas pequeno cabe em qualquer computador.
      const top = (first / SHEET_COLUMNS) * cell.height;
      FRAMES.slice(first, first + SHEET_COLUMNS).forEach(({ clip, time, lift, grounded }, column) => {
        const pose = toBones(solve(clip, time, personality, figure), rest, size);
        tilt(pose);
        const red: Posed = {
          x: 0, y: -lift * CHARACTER_SCALE, depth: 0, yaw: 0, shaft: null, pose, light: LIGHT,
          resident: { personality, look },
        };
        gl.viewport(column * frame.width, 0, frame.width, frame.height);
        gl.scissor(column * frame.width, 0, frame.width, frame.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        models.begin(VIEW, 'solid');
        models.draw(red, false, false);
        if (shot === 'full' && grounded) drawShadow(context, column * cell.width, top, cell);
      });
      context.drawImage(canvas, 0, top, sheet.width, cell.height);
      // Devolve o controle ao navegador entre uma fileira e outra, para o jogo não travar.
      await new Promise((next) => { setTimeout(next, 0); });
    }
    return sheet;
  }
}

/** A sombra redonda e macia embaixo dos pés. */
function drawShadow(context: CanvasRenderingContext2D, x: number, y: number, cell: { width: number }): void {
  const radius = 15 * CHARACTER_SCALE;
  context.save();
  context.translate(x + cell.width / 2, y + (GROUND - 0.2) * CHARACTER_SCALE);
  context.scale(1, 0.23);
  const fade = context.createRadialGradient(0, 0, radius * 0.1, 0, 0, radius);
  fade.addColorStop(0, 'rgba(0,0,0,0.42)');
  fade.addColorStop(0.5, 'rgba(0,0,0,0.24)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = fade;
  context.fillRect(-radius, -radius, radius * 2, radius * 2);
  context.restore();
}
