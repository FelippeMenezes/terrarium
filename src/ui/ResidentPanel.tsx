import { ACTIVITY_LABELS, ATTRIBUTE_LABELS, GENDER_LABELS, MOOD_LABELS } from '../labels.ts';
import { session } from '../session.ts';
import { ATTRIBUTE_IDS, MAX_ATTRIBUTE, MAX_LEVEL } from '../sim/residents/attributes.ts';
import { FULL_ENERGY, HIGH_ENERGY, LOW_ENERGY, moodOf } from '../sim/residents/mood.ts';
import { isRunning } from '../sim/world/pace.ts';
import type { Resident } from '../sim/types.ts';

/** O que o Red faz agora, em uma frase. */
function statusOf(resident: Resident): string {
  const { state, activity, romance, entering } = resident;
  if (entering) return 'Agora: entrar no aquário';
  if (romance) return 'Agora: namorar';
  const label = ACTIVITY_LABELS[activity];
  if (state === 'doing') return `Agora: ${label}`;
  // "Indo comer", mas "Indo ao banheiro": o rótulo já começa com "ir"
  return isRunning(resident) ? `Correndo para ${label}` : `Indo ${label.replace(/^ir /, '')}`;
}

/** Como está o Red selecionado, ou uma dica quando não há nenhum. */
export function ResidentPanel({ resident }: { resident: Resident | undefined }) {
  if (!resident) {
    return (
      <section>
        <h2>Red</h2>
        <p>Clique em um Red para ver como ele está. Para mandá-lo a outra sala, arraste-o até lá.</p>
      </section>
    );
  }
  return (
    <section>
      <h2>{resident.name}</h2>
      <p>Nível {String(resident.level).padStart(2, '0')} de {MAX_LEVEL}</p>
      <p>Gênero: {GENDER_LABELS[resident.look.gender].toLowerCase()}</p>
      <p>{MOOD_LABELS[moodOf(resident)]}. {resident.look.pregnant && 'Grávida. '}{statusOf(resident)}.</p>
      <label className="energy">
        Energia: {Math.round(resident.energy)}%
        <meter
          min={0} max={FULL_ENERGY} low={LOW_ENERGY} high={HIGH_ENERGY} optimum={FULL_ENERGY} value={resident.energy}
        />
      </label>
      <h3>VALORES</h3>
      {ATTRIBUTE_IDS.map((id) => (
        <div key={id} className="attribute">
          <span>{ATTRIBUTE_LABELS[id]}</span>
          <span>{resident.attributes[id]} de {MAX_ATTRIBUTE}</span>
        </div>
      ))}
      <button
        type="button"
        className="secondary"
        onClick={() => { session.cameraRequest = { follow: resident.id }; }}
      >
        Seguir {resident.name}
      </button>
    </section>
  );
}
