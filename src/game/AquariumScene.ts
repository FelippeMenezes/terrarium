import Phaser from 'phaser';
import { session, world } from '../session';
import type { Resident } from '../sim/types';
import { STEP_SECONDS } from '../sim/World';
import { Actor } from './Actor';
import { AquariumMap } from './AquariumMap';
import { CameraControl } from './CameraControl';
import { CHARACTER_SCALE } from './characters';
import { Doors } from './Doors';
import { type Project, ResidentMotion } from './ResidentMotion';
import { ResidentSprites } from './ResidentSprites';
import { floorY } from './rooms';
import { SaloonDoors } from './SaloonDoors';
import { isAsleep } from './snore';

const STEP_MS = STEP_SECONDS * 1000;
/** Depois de uma travada longa, o jogo perde tempo em vez de tentar recuperar tudo. */
const MAX_STEPS_PER_FRAME = 5;

const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;

/** Só desenha e recebe cliques. As regras do jogo ficam em src/sim. */
export class AquariumScene extends Phaser.Scene {
  private readonly motions = new Map<number, ResidentMotion>();
  private readonly actors = new Map<number, Actor>();
  /** Só sem placa de vídeo. */
  private sprites: ResidentSprites | null = null;
  private readonly doors = new Doors(world.layout);
  private readonly saloon = new SaloonDoors(world.layout);
  private map!: AquariumMap;
  private control!: CameraControl;
  private accumulator = 0;

  constructor() {
    super('aquarium');
  }

  create(): void {
    const canvasMode = this.game.renderer.type === Phaser.CANVAS;
    this.map = new AquariumMap(this, canvasMode, world.layout, this.doors, this.saloon);
    this.control = new CameraControl(this);
    if (canvasMode) this.sprites = new ResidentSprites(this, world.layout, this.doors);
    // No 3D, este canvas só recebe o mouse. Transparente, o navegador nem precisa compô-lo.
    else this.game.canvas.style.opacity = '0';
    session.renderer = canvasMode ? 'Canvas' : 'WebGL';
    // Ao soltar, e só se não foi um arraste do mapa.
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      const target = this.control.dragged ? null : this.residentAt(pointer);
      if (target) session.selectedId = target.id;
    });
    this.measureFrameCost();
  }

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
    this.control.update(delta, target && {
      x: lerp(target.previousX, target.x, progress),
      y: floorY(lerp(target.previousFloor, target.floor, progress)) - 50,
    });
    const visible = this.control.visibleArea();
    this.map.update(visible, this.control.distance);
    for (const resident of world.residents) {
      let motion = this.motions.get(resident.id);
      if (!motion) this.motions.set(resident.id, motion = new ResidentMotion(resident));
      motion.update(progress, delta, this.time.now, visible, this.project);
    }
    this.doors.update(delta, this.motions.values());
    this.saloon.update(delta, this.motions.values());
    for (const motion of this.motions.values()) if (this.saloon.hides(motion)) motion.visible = false;
    this.map.drawOpenings(visible);
    if (this.sprites) this.sprites.draw(this.motions.values(), session.selectedId);
    else this.map.drawScene(this.updateActors(delta));

    const hovered = !this.input.activePointer.isDown && this.residentAt(this.input.activePointer);
    this.game.canvas.style.cursor = hovered ? 'pointer' : '';
    session.fps = this.game.loop.actualFps;
  }

  private readonly project: Project = (x, floor, depth, height) =>
    this.map.project(x, floor, depth, height);

  private updateActors(delta: number): Actor[] {
    const shown: Actor[] = [];
    for (const [id, motion] of this.motions) {
      let actor = this.actors.get(id);
      if (!actor) this.actors.set(id, actor = new Actor(motion, world.layout));
      actor.update(delta, this.time.now);
      actor.selected = id === session.selectedId;
      if (motion.visible) shown.push(actor);
    }
    return shown;
  }

  /** Quem está sob o ponteiro. Se houver mais de um, o que está mais perto do vidro. */
  private residentAt(pointer: Phaser.Input.Pointer): Resident | null {
    const at = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    let nearest: ResidentMotion | null = null;
    for (const motion of this.motions.values()) {
      if (!motion.visible) continue;
      const lying = isAsleep(motion.clip);
      const size = CHARACTER_SCALE * motion.screen.scale;
      const [halfWidth, height] = lying ? [20 * size, 32 * size] : [19 * size, 66 * size];
      const inside = Math.abs(at.x - motion.screen.x) < halfWidth
        && at.y < motion.screen.y && at.y > motion.screen.y - height;
      if (inside && (!nearest || motion.depth < nearest.depth)) nearest = motion;
    }
    return nearest && nearest.resident;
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
