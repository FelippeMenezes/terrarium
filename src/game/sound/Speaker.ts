import { loadBinary } from '../files.ts';
import type { ClothesId } from '../../sim/residents/wardrobe.ts';
import { SHOES, STEP_SLOT, stepFile } from './stepFormat.ts';

/** Quantos sons podem tocar ao mesmo tempo. Mais que isso vira ruído, e cada um custa processador. */
const VOICES = 8;
/** Vozes guardadas para o que está no centro da tela: uma multidão em volta não pode ocupar todas. */
const RESERVED = 3;
/** A partir deste volume, um som pode usar as vozes guardadas. */
const IMPORTANT = 0.35;
/** Folga para vários passos somados não estourarem a caixa de som. */
const HEADROOM = 0.8;
/** Depois de tanto silêncio, em milissegundos, o sistema de som é desligado. */
const SLEEP_AFTER = 1500;

/** Um caminho pronto até a caixa de som: volume e lado. É reaproveitado; só a fonte (`source`) é nova a cada som. */
interface Voice { gain: GainNode; pan: StereoPannerNode; busyUntil: number }

/**
 * Fala com o som do navegador (Web Audio). Não sabe o que é um Red: só recebe que som tocar, e como.
 *
 * Não usa o som do Phaser, que continua desligado: ele traria um segundo sistema inteiro, e aqui bastam estas linhas.
 */
export class Speaker {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  /** As pisadas de cada calçado. Falta a que ainda não chegou. */
  private readonly steps = new Map<ClothesId, AudioBuffer>();
  private readonly voices: Voice[] = [];
  private volume = 0;
  /** Há quanto tempo não há o que ouvir, em milissegundos. */
  private quiet = 0;
  private awake = false;
  private broken = false;

  constructor() {
    // Com a aba escondida o jogo para, e o som não tem por que continuar ligado.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.sleep();
    });
  }

  /** Uma vez por quadro. `needed`: a câmera está perto o bastante para se ouvir algo. Devolve se já dá para tocar. */
  update(needed: boolean, volume: number, delta: number): boolean {
    if (needed) {
      this.quiet = 0;
      this.wake();
    } else if (this.awake && (this.quiet += delta) > SLEEP_AFTER) this.sleep();
    if (this.context && this.master && volume !== this.volume) {
      this.volume = volume;
      // Em uma rampa curta: um salto de volume se ouve como um estalo.
      this.master.gain.setTargetAtTime(volume * HEADROOM, this.context.currentTime, 0.03);
    }
    return needed && this.context?.state === 'running';
  }

  /** Toca uma pisada deste calçado, se houver voz livre. Nunca interrompe um som no meio, porque isso dá um estalo. */
  play(shoe: ClothesId, variant: number, loudness: number, pan: number, rate: number): void {
    const { context } = this;
    const buffer = this.steps.get(shoe);
    if (!context || !buffer) return;
    const now = context.currentTime;
    const last = loudness >= IMPORTANT ? VOICES : VOICES - RESERVED;
    for (let i = 0; i < last; i++) {
      const voice = this.voices[i]!;
      if (voice.busyUntil > now) continue;
      voice.busyUntil = now + STEP_SLOT / rate;
      voice.gain.gain.value = loudness;
      voice.pan.pan.value = pan;
      // O navegador só deixa usar cada fonte uma vez. Ela é leve: a gravação é a mesma, dividida por todas.
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      source.connect(voice.gain);
      source.start(0, variant * STEP_SLOT, STEP_SLOT);
      return;
    }
  }

  /** Liga o sistema de som. O navegador só permite depois de um clique ou de uma tecla do jogador. */
  private wake(): void {
    if (this.awake || this.broken || !navigator.userActivation?.hasBeenActive) return;
    this.awake = true;
    try {
      this.context ??= this.open();
      this.context.resume().catch(this.giveUp);
    } catch (error) {
      this.giveUp(error);
    }
  }

  private sleep(): void {
    if (!this.awake) return;
    this.awake = false;
    this.context?.suspend().catch(this.giveUp);
  }

  private open(): AudioContext {
    // "balanced": um pouco mais de folga que o normal, para o som não picotar em um processador fraco.
    const context = new AudioContext({ latencyHint: 'balanced' });
    const master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    this.master = master;
    for (let i = 0; i < VOICES; i++) {
      const gain = context.createGain();
      const pan = context.createStereoPanner();
      gain.connect(pan).connect(master);
      this.voices.push({ gain, pan, busyUntil: 0 });
    }
    for (const shoe of SHOES) void this.load(context, shoe);
    return context;
  }

  /** Se um arquivo falhar, só aquele calçado fica mudo. */
  private async load(context: AudioContext, shoe: ClothesId): Promise<void> {
    try {
      this.steps.set(shoe, await context.decodeAudioData(await loadBinary(stepFile(shoe))));
    } catch (error) {
      console.warn(`Sem o som deste calçado: ${shoe}.`, error);
    }
  }

  /** Sem som, o jogo continua. */
  private readonly giveUp = (error: unknown): void => {
    this.broken = true;
    console.warn('O jogo vai seguir sem som.', error);
  };
}
