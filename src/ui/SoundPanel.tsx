import { session } from '../session.ts';

/** O volume do jogo. Em zero, o sistema de som é desligado de verdade. */
export function SoundPanel() {
  const percent = Math.round(session.volume * 100);
  return (
    <section>
      <h2>Som</h2>
      <label>
        Volume: {percent === 0 ? 'mudo' : `${percent}%`}
        <input
          type="range" min={0} max={100} step={5} value={percent}
          onChange={(event) => { session.volume = Number(event.target.value) / 100; }}
        />
      </label>
      <p>Aproxime a câmera para ouvir os passos. O som segue o centro da tela.</p>
    </section>
  );
}
