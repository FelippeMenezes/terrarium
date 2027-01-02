import Phaser from 'phaser';
import { session, world } from '../../session.ts';
import { lerp } from '../../sim/math.ts';
import { STEP_SECONDS } from '../../sim/world/settings.ts';
import { ResidentSprites } from '../images/ResidentSprites.ts';
import { Doors } from '../mechanisms/Doors.ts';
import { Machinery } from '../mechanisms/Machinery.ts';
import { Actor } from '../residents/Actor.ts';
import { type Project, ResidentMotion } from '../residents/ResidentMotion.ts';
import { floorY } from '../scenery/rooms.ts';
import { Sounds } from '../sound/Sounds.ts';
import { AquariumMap } from './AquariumMap.ts';
import { CameraControl } from './CameraControl.ts';
import { Hand } from './Hand.ts';
import { residentAt } from './residentAt.ts';

const STEP_MS = STEP_SECONDS * 1000;
/** Depois de uma travada longa, o jogo perde tempo em vez de tentar recuperar tudo. */
const MAX_STEPS_PER_FRAME = 5;

/**
 * A cena do Phaser: o laço do jogo. A cada quadro ela avança a simulação e manda cada parte do desenho se atualizar.
 * As regras do jogo ficam em src/sim.
 */
export class AquariumScene extends Phaser.Scene {
  private readonly motions = new Map<number, ResidentMotion>();
  private readonly actors = new Map<number, Actor>();
  /** Só sem placa de vídeo. */
  private sprites: ResidentSprites | null = null;
  private readonly doors = new Doors(world.layout);
  private readonly machinery = new Machinery(world.layout, world.hatch, world.tires);
  private readonly sounds = new Sounds();
  private map!: AquariumMap;
  private control!: CameraControl;
  /** Milissegundos que já passaram na tela e ainda não na simulação. */
  private accumulator = 0;
  private hand!: Hand;
  /** Os Reds na tela, no 3D. A lista é reaproveitada, para não criar outra a cada quadro. */
  private readonly shown: Actor[] = [];

  constructor() {
    super('aquarium');
  }

  /** Monta tudo, uma vez, quando o Phaser termina de abrir. */
  create(): void {
    const canvasMode = this.game.renderer.type === Phaser.CANVAS;
    this.map = new AquariumMap(this, canvasMode, world.layout, this.doors, this.machinery);
    this.control = new CameraControl(this);
    if (canvasMode) this.sprites = new ResidentSprites(this, world.layout, this.doors, this.machinery.toilets, this.project);
    // No 3D, este canvas só recebe o mouse. Transparente, o navegador nem precisa compô-lo.
    else this.game.canvas.style.opacity = '0';
    session.renderer = canvasMode ? 'Canvas' : 'WebGL';
    this.hand = new Hand(this, this.control, () =>
      residentAt(this.cameras.main, this.input.activePointer, this.motions.values()),
    );
    this.measureFrameCost();
  }

  /** Um quadro do jogo: avança a simulação, move a câmera e desenha. O Phaser o chama umas 60 vezes por segundo. */
  override update(_time: number, delta: number): void {
    this.accumulator = Math.min(this.accumulator + delta, STEP_MS * MAX_STEPS_PER_FRAME);
    while (this.accumulator >= STEP_MS) {
      world.step();
      this.accumulator -= STEP_MS;
    }

    // A simulação dá 10 passos por segundo; aqui suavizamos entre um passo e outro.
    const progress = this.accumulator / STEP_MS;
    const followed = this.control.followedId;
    const target = followed === null ? undefined : world.find(followed);
    if (this.hand.carry) this.control.pushFrom(this.input.activePointer, delta);
    this.control.update(delta, target && {
      x: lerp(target.previousX, target.x, progress),
      y: floorY(lerp(target.previousFloor, target.floor, progress)) - 50,
    });
    // Depois da câmera, para a imagem não ficar um quadro atrás do cursor.
    this.hand.update(delta);
    const visible = this.control.visibleArea();
    this.map.update(visible, this.control.distance);
    for (const resident of world.residents) {
      let motion = this.motions.get(resident.id);
      if (!motion) this.motions.set(resident.id, motion = new ResidentMotion(resident, world.layout));
      motion.update(progress, delta, this.time.now, visible, this.project);
    }
    this.sounds.update(this.motions.values(), visible, this.control.zoom, session.volume, delta);
    this.doors.update(delta, this.motions.values());
    this.machinery.update(delta, world.residents, this.time.now, progress);
    this.map.drawMoving(visible);
    if (this.sprites) {
      this.sprites.draw(this.motions, session.selectedId);
      this.sprites.drawCarried(this.hand.carry);
    } else this.map.drawScene(this.updateActors(delta), this.hand.carry);

    this.hand.updateCursor();
    session.fps = this.game.loop.actualFps;
  }

  private readonly project: Project = (x, floor, depth, height) =>
    this.map.project(x, floor, depth, height);

  /** Atualiza cada Red em 3D e devolve os que estão na tela. */
  private updateActors(delta: number): Actor[] {
    const { shown } = this;
    shown.length = 0;
    for (const [id, motion] of this.motions) {
      let actor = this.actors.get(id);
      if (!actor) this.actors.set(id, actor = new Actor(motion, world.layout));
      actor.update(delta, this.time.now);
      actor.selected = id === session.selectedId;
      if (motion.visible) shown.push(actor);
    }
    return shown;
  }

  /** Mede a CPU gasta entre o começo e o fim de cada quadro (média móvel). */
  private measureFrameCost(): void {
    let start = 0;
    this.game.events.on(Phaser.Core.Events.PRE_STEP, () => {
      start = performance.now();
    });
    this.game.events.on(Phaser.Core.Events.POST_RENDER, () => {
      if (start) session.frameCost = lerp(session.frameCost, performance.now() - start, 0.05);
    });
  }
}
