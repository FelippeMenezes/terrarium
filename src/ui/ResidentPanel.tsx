import { ACTIVITY_LABELS, ATTRIBUTE_LABELS, PERSONALITY_LABELS } from '../labels.ts';
import { session } from '../session.ts';
import { ATTRIBUTE_IDS, MAX_ATTRIBUTE, MAX_LEVEL } from '../sim/residents/attributes.ts';
import type { Resident } from '../sim/types.ts';

/** Uma necessidade em barra: vermelha abaixo de 30, verde acima de 60. */
function Need({ label, value }: { label: string; value: number }) {
  return (
    <label className="need">
      {label}
      <meter min={0} max={100} low={30} high={60} optimum={100} value={value} />
    </label>
  );
}

/** O que o Red faz agora, em uma frase. */
function statusOf({ state, activity, changing, running, sentTo }: Resident): string {
  if (!changing) {
    const label = ACTIVITY_LABELS[activity];
    if (state === 'doing') return `Agora: ${label}`;
    // "Indo dormir", mas "Indo ao banheiro": o rótulo já começa com "ir"
    return running ? `Correndo para ${label}` : `Indo ${label.replace(/^ir /, '')}`;
  }
  const goal = sentTo ? 'se vestir e sair' : changing === 'nightwear' ? 'pôr o pijama' : 'se vestir';
  if (state === 'doing') return `No armário, para ${goal}`;
  if (state === 'waiting') return `Na fila do armário, para ${goal}`;
  return running ? `Correndo ao armário, para ${goal}` : `Indo ao armário, para ${goal}`;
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
      <p>{PERSONALITY_LABELS[resident.personality]}. {statusOf(resident)}.</p>
      <Need label="Comida" value={resident.needs.food} />
      <Need label="Energia" value={resident.needs.energy} />
      <Need label="Diversão" value={resident.needs.fun} />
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
