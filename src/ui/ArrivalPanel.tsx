import { world } from '../session.ts';
import { MAX_RESIDENTS } from '../sim/world/settings.ts';

/** Segundos como em um relógio: 65 vira "1:05". */
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Quanto falta para a próxima pessoa encolhida chegar pela tampa da entrada. */
export function ArrivalPanel() {
  const full = world.residents.length >= MAX_RESIDENTS;
  return (
    <section>
      <h2>Próxima chegada</h2>
      <p>{full ? 'O aquário está cheio.' : `Alguém encolhido chega em ${clock(Math.ceil(world.untilArrival))}.`}</p>
    </section>
  );
}
