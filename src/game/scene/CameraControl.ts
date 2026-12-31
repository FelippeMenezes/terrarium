import Phaser from 'phaser';
import { session, world } from '../../session.ts';
import { clamp } from '../../sim/math.ts';
import { FLOOR_HEIGHT, GRAVEL_HEIGHT, MAP_HEIGHT, MAP_WIDTH } from '../scenery/rooms.ts';

/** Quanto da parede da casa aparece em volta do aquário. */
const HOUSE_MARGIN = 300;
/** O aquário mais o cascalho do fundo. */
const FULL_HEIGHT = MAP_HEIGHT + GRAVEL_HEIGHT;
const MAX_ZOOM = 1.7;
/** Distância da câmera, em alturas de tela. Quanto menor, mais forte a perspectiva. */
const DISTANCE = 1.4;
/** Quantos andares cabem na tela ao abrir o jogo. */
const START_FLOORS = 2.82;
/** Movimento, em pixels, a partir do qual um clique vira arraste. */
const DRAG_THRESHOLD = 6;
/** Faixa junto às bordas que empurra a câmera, em pixels, e a velocidade na beirada, em pixels por milissegundo. */
const EDGE = 70;
const EDGE_SPEED = 0.9;

/** Câmera do mapa: arrastar, roda do mouse, seguir um Red e botões do painel. */
export class CameraControl {
  /** O Red que a câmera segue. */
  followedId: number | null = null;
  /** O cursor segura um Red: arrastar não move o mapa, a não ser perto das bordas da tela. */
  holding = false;
  /** O último toque foi um arraste, e não um clique. */
  dragged = false;

  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private readonly center = { x: world.layout.elevators[0]?.x ?? MAP_WIDTH / 2, y: FLOOR_HEIGHT * 1.6 };
  /** Pixels da tela por unidade do mapa. */
  zoom: number;
  /** Para onde o zoom vai aos poucos. */
  private targetZoom: number;
  /** Ponto da tela que deve ficar parado durante o zoom. */
  private anchor: { x: number; y: number } | null = null;

  constructor(scene: Phaser.Scene) {
    this.camera = scene.cameras.main;
    this.zoom = this.camera.height / (FLOOR_HEIGHT * START_FLOORS);
    this.targetZoom = this.zoom;

    const { input } = scene;
    input.on('pointerdown', () => {
      this.dragged = false;
    });
    input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown) return;
      if (!this.dragged && pointer.getDistance() < DRAG_THRESHOLD) return;
      this.dragged = true;
      if (this.holding) return;
      this.followedId = null;
      this.center.x -= (pointer.x - pointer.prevPosition.x) / this.zoom;
      this.center.y -= (pointer.y - pointer.prevPosition.y) / this.zoom;
    });
    input.on('wheel', (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      this.zoomBy(Math.exp(-dy * 0.0014), { x: pointer.x, y: pointer.y });
    });
  }

  /** Com um Red no cursor, encostar na borda da tela leva a câmera para lá: é como se chega a outro andar. */
  pushFrom({ x, y }: { x: number; y: number }, delta: number): void {
    const { camera, center, zoom } = this;
    const push = (at: number, size: number) => clamp((EDGE - at) / EDGE, 0, 1) - clamp((at - size + EDGE) / EDGE, 0, 1);
    center.x -= (push(x, camera.width) * EDGE_SPEED * delta) / zoom;
    center.y -= (push(y, camera.height) * EDGE_SPEED * delta) / zoom;
  }

  /** Ponto do mapa, junto ao vidro, sob um ponto da tela. */
  mapPoint({ x, y }: { x: number; y: number }): { x: number; y: number } {
    const { camera, center, zoom } = this;
    return { x: center.x + (x - camera.width / 2) / zoom, y: center.y + (y - camera.height / 2) / zoom };
  }

  /** O contrário de `mapPoint`. */
  screenPoint({ x, y }: { x: number; y: number }): { x: number; y: number } {
    const { camera, center, zoom } = this;
    return { x: camera.width / 2 + (x - center.x) * zoom, y: camera.height / 2 + (y - center.y) * zoom };
  }

  /** Move a câmera um pouco, a cada quadro. `followed`: onde está quem ela segue. */
  update(delta: number, followed: { x: number; y: number } | undefined): void {
    this.attendRequest();
    const { camera, center } = this;
    const ease = 1 - Math.exp(-delta / 90);

    const before = this.zoom;
    this.targetZoom = clamp(this.targetZoom, this.minZoom(), MAX_ZOOM);
    this.zoom += (this.targetZoom - this.zoom) * ease;
    if (this.anchor && !followed) {
      const shift = 1 / before - 1 / this.zoom;
      center.x += (this.anchor.x - camera.width / 2) * shift;
      center.y += (this.anchor.y - camera.height / 2) * shift;
    }
    if (followed) {
      center.x += (followed.x - center.x) * ease;
      center.y += (followed.y - center.y) * ease;
    }

    center.x = this.keepInside(center.x, camera.width, MAP_WIDTH);
    center.y = this.keepInside(center.y, camera.height, FULL_HEIGHT);
    camera.setZoom(this.zoom);
    camera.centerOn(center.x, center.y);
  }

  /** Distância da câmera ao aquário. Afastar o zoom é afastar a câmera de verdade. */
  get distance(): number {
    return (this.camera.height / this.zoom) * DISTANCE;
  }

  /** Trecho do mapa que aparece na tela. */
  visibleArea(): Phaser.Geom.Rectangle {
    const width = this.camera.width / this.zoom;
    const height = this.camera.height / this.zoom;
    return new Phaser.Geom.Rectangle(this.center.x - width / 2, this.center.y - height / 2, width, height);
  }

  /** `anchor`: o ponto da tela que fica parado. null = o centro. */
  private zoomBy(factor: number, anchor: { x: number; y: number } | null): void {
    this.targetZoom = clamp(this.targetZoom * factor, this.minZoom(), MAX_ZOOM);
    this.anchor = anchor;
  }

  /** Atende o último pedido dos botões do painel. */
  private attendRequest(): void {
    const request = session.cameraRequest;
    if (request === null) return;
    session.cameraRequest = null;
    if (request === 'in') this.zoomBy(1.5, null);
    else if (request === 'out') this.zoomBy(1 / 1.5, null);
    else if (request === 'all') {
      this.followedId = null;
      this.zoomBy(0, null);
    } else {
      this.followedId = request.follow;
      this.targetZoom = Math.max(this.targetZoom, this.camera.height / (FLOOR_HEIGHT * START_FLOORS));
    }
  }

  /** Afastado ao máximo, cabe o aquário inteiro. */
  private minZoom(): number {
    return Math.min(
      this.camera.width / (MAP_WIDTH + HOUSE_MARGIN * 2),
      this.camera.height / (FULL_HEIGHT + HOUSE_MARGIN * 2),
    );
  }

  /** Não deixa a câmera sair da casa. Se o mapa inteiro cabe na tela, centraliza. */
  private keepInside(value: number, screen: number, size: number): number {
    const half = screen / this.zoom / 2;
    const min = half - HOUSE_MARGIN;
    const max = size + HOUSE_MARGIN - half;
    return min > max ? size / 2 : clamp(value, min, max);
  }
}
