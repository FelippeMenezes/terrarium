import { ATTRIBUTE_LABELS } from '../../labels.ts';
import {
  ATTRIBUTE_IDS, type AttributeId, type Attributes, canRaise, MAX_FAVORITES, MAX_STARTING, pointsLeft,
} from '../../sim/residents/attributes.ts';

/** O que falta repartir, em palavras. */
function leftText(left: number): string {
  if (left === 0) return 'Todos os pontos foram usados.';
  return left === 1 ? 'Falta 1 ponto.' : `Faltam ${left} pontos.`;
}

/** Os pontos dos VALORES de um Red novo. As regras são da simulação: aqui, elas só ligam e desligam os botões. */
export function AttributePoints({ value, onChange }: { value: Attributes; onChange: (value: Attributes) => void }) {
  const change = (id: AttributeId, by: 1 | -1) => onChange({ ...value, [id]: value[id] + by });
  return (
    <fieldset>
      <legend>VALORES</legend>
      <p>Até {MAX_STARTING} pontos em cada um, e só {MAX_FAVORITES} deles podem ter {MAX_STARTING}.</p>
      {ATTRIBUTE_IDS.map((id) => (
        <div key={id} className="attribute">
          <span>{ATTRIBUTE_LABELS[id]}</span>
          <button
            type="button" aria-label={`Tirar um ponto de ${ATTRIBUTE_LABELS[id]}`}
            disabled={value[id] === 0} onClick={() => change(id, -1)}
          >
            −
          </button>
          <output>{value[id]}</output>
          <button
            type="button" aria-label={`Pôr um ponto em ${ATTRIBUTE_LABELS[id]}`}
            disabled={!canRaise(value, id)} onClick={() => change(id, 1)}
          >
            +
          </button>
        </div>
      ))}
      <p role="status">{leftText(pointsLeft(value))}</p>
    </fieldset>
  );
}
