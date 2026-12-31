import Phaser from 'phaser';
import { session, world } from '../../session.ts';
import type { Resident } from '../../sim/types.ts';
import { FLOOR_HEIGHT, ROOM_INNER } from '../scenery/rooms.ts';
import type { CameraControl } from './CameraControl.ts';
import { Carry } from './Carry.ts';

/**
 * A mão do jogador: clicar em um Red para selecioná-lo, ou arrastá-lo até outra sala. O que decide entre arrastar o mapa e
 * o Red é o que há sob o cursor quando o botão do mouse desce.
 */
export class Hand {
  /** O Red na ponta do cursor, ou null se não há nenhum. */
  carry: Carry | null = null;
  /** Red sob o cursor quando o botão desceu: pode virar um clique ou um arraste. */
  private pressed: Resident | null = null;
  /** Moldura da sala em que o Red vai cair. É um elemento da página: serve nos dois modos, sem desenho novo. */
  private readonly target = document.createElement('div');

  /** `underCursor` diz que Red está sob o cursor agora. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly control: CameraControl,
    private readonly underCursor: () => Resident | null,
  ) {
    const { input, game } = scene;
    this.target.className = 'drop-target';
    this.target.hidden = true;
    game.canvas.after(this.target);
    input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.press(pointer));
    input.on('pointerup', (pointer: Phaser.Input.Pointer) => this.release(pointer));
    // Soltar no painel, fora da janela, ou apertar Esc: desiste, e nada muda.
    input.on('pointerupoutside', () => this.letGo());
    game.events.on(Phaser.Core.Events.BLUR, () => this.letGo());
    window.addEventListener('keydown', ({ key }) => {
      if (key === 'Escape') this.letGo();
    });
  }

  /** O cursor puxou um Red além de um clique: carrega a imagem dele, e destaca a sala que está embaixo. */
  update(delta: number): void {
    const { control, pressed, target } = this;
    if (pressed && !this.carry && control.dragged) {
      this.carry = new Carry(pressed);
      session.selectedId = pressed.id;
      control.followedId = null;
    }
    const { carry } = this;
    if (!carry) return;

    const pointer = this.scene.input.activePointer;
    const { x, y } = control.mapPoint(pointer);
    const room = world.openRoomAt(carry.resident.id, x, Math.floor(y / FLOOR_HEIGHT));
    carry.welcome = room !== null;
    carry.update(delta, x, y, pointer.x, control.zoom);
    target.hidden = !room;
    if (!room) return;
    const corner = control.screenPoint({ x: room.left, y: room.floor * FLOOR_HEIGHT });
    target.style.transform = `translate(${corner.x}px, ${corner.y}px)`;
    target.style.width = `${room.width * control.zoom}px`;
    target.style.height = `${ROOM_INNER.height * control.zoom}px`;
  }

  /** O desenho do cursor diz o que dá para fazer ali. */
  updateCursor(): void {
    const {
      carry,
      scene: { game, input },
    } = this;
    let cursor = '';
    if (carry) cursor = carry.welcome ? 'grabbing' : 'not-allowed';
    else if (!input.activePointer.isDown && this.underCursor()) cursor = 'pointer';
    game.canvas.style.cursor = cursor;
  }

  /** O botão do mouse desceu. */
  private press(pointer: Phaser.Input.Pointer): void {
    this.pressed = pointer.leftButtonDown() ? this.underCursor() : null;
    this.control.holding = this.pressed !== null;
  }

  /** O botão subiu: solta o Red na sala, ou seleciona quem foi clicado. */
  private release(pointer: Phaser.Input.Pointer): void {
    if (this.carry) {
      const { x, y } = this.control.mapPoint(pointer);
      world.send(this.carry.resident.id, x, Math.floor(y / FLOOR_HEIGHT));
    } else if (!this.control.dragged) {
      const clicked = this.underCursor();
      if (clicked) session.selectedId = clicked.id;
    }
    this.letGo();
  }

  /** `control.holding` só muda no próximo clique: depois do Esc, o mapa não sai andando com o botão ainda apertado. */
  private letGo(): void {
    this.pressed = null;
    this.carry = null;
    this.target.hidden = true;
  }
}
