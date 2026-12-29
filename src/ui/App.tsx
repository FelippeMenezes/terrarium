import { useEffect, useReducer, useState, type FormEvent } from 'react';
import { ACTIVITY_LABELS, HAIR_STYLE_LABELS, PERSONALITY_LABELS } from '../labels';
import { HAIRS, session, SHIRTS, SKINS, world } from '../session';
import type { HairStyle, Personality, Resident } from '../sim/types';

/**
 * Redesenha o painel 4 vezes por segundo, lendo o estado atual da simulação.
 * Fazer isso a cada quadro (60 vezes) gastaria CPU à toa em um PC velho.
 */
function useRefresh(milliseconds: number): void {
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    const timer = setInterval(refresh, milliseconds);
    return () => clearInterval(timer);
  }, [milliseconds]);
}

function usedHeap(): string {
  // performance.memory só existe no Chrome, e por isso não está nos tipos padrão.
  const { memory } = performance as Performance & { memory?: { usedJSHeapSize: number } };
  return memory ? `${Math.round(memory.usedJSHeapSize / 1048576)} MB` : 'n/d';
}

function PerformancePanel() {
  return (
    <section>
      <h2>Desempenho</h2>
      <dl>
        <dt>FPS</dt><dd>{Math.round(session.fps)}</dd>
        <dt>CPU por quadro</dt><dd>{session.frameCost.toFixed(1)} ms</dd>
        <dt>Memória do JS</dt><dd>{usedHeap()}</dd>
        <dt>Desenho</dt><dd>{session.renderer}</dd>
        <dt>Reds</dt><dd>{world.residents.length}</dd>
      </dl>
    </section>
  );
}

function CameraPanel() {
  return (
    <section>
      <h2>Câmera</h2>
      <p>Arraste para andar pelo aquário e use a roda do mouse para aproximar.</p>
      <div className="camera">
        <button type="button" onClick={() => { session.cameraRequest = 'in'; }}>Aproximar</button>
        <button type="button" onClick={() => { session.cameraRequest = 'out'; }}>Afastar</button>
        <button type="button" onClick={() => { session.cameraRequest = 'all'; }}>Ver tudo</button>
      </div>
    </section>
  );
}

function Need({ label, value }: { label: string; value: number }) {
  return (
    <label className="need">
      {label}
      <meter min={0} max={100} low={30} high={60} optimum={100} value={value} />
    </label>
  );
}

function ResidentPanel({ resident }: { resident: Resident | undefined }) {
  if (!resident) {
    return <section><h2>Red</h2><p>Clique em um Red para ver como ele está.</p></section>;
  }
  const doing = resident.state === 'doing';
  const inCloset = resident.spot === 'closet';
  const status = inCloset
    ? (doing ? 'No closet' : 'Indo ao closet') : `${doing ? 'Agora:' : 'Indo'} ${ACTIVITY_LABELS[resident.activity]}`;
  return (
    <section>
      <h2>{resident.name}</h2>
      <p>{PERSONALITY_LABELS[resident.personality]}. {status}.</p>
      <Need label="Comida" value={resident.needs.food} />
      <Need label="Energia" value={resident.needs.energy} />
      <Need label="Diversão" value={resident.needs.fun} />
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

function Swatches(props: {
  label: string; colors: string[]; value: string; onChange: (color: string) => void;
}) {
  return (
    <fieldset>
      <legend>{props.label}</legend>
      {props.colors.map((color, index) => (
        <button
          key={color}
          type="button"
          className="swatch"
          style={{ background: color }}
          aria-label={`${props.label} ${index + 1}`}
          aria-pressed={color === props.value}
          onClick={() => props.onChange(color)}
        />
      ))}
    </fieldset>
  );
}

function CreateForm() {
  const [name, setName] = useState('');
  const [personality, setPersonality] = useState<Personality>('glutton');
  const [skin, setSkin] = useState(SKINS[0]!);
  const [hair, setHair] = useState(HAIRS[0]!);
  const [hairStyle, setHairStyle] = useState<HairStyle>('short');
  const [shirt, setShirt] = useState(SHIRTS[0]!);
  const [full, setFull] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const resident = world.add({ name: trimmed, personality, look: { skin, hair, hairStyle, shirt } });
    setFull(!resident);
    if (!resident) return;
    session.selectedId = resident.id;
    session.cameraRequest = { follow: resident.id };
    setName('');
  }

  return (
    <form onSubmit={submit}>
      <h2>Encolher alguém</h2>
      <label>
        Nome
        <input value={name} maxLength={16} required onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Personalidade
        <select value={personality} onChange={(e) => setPersonality(e.target.value as Personality)}>
          {Object.entries(PERSONALITY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <Swatches label="Pele" colors={SKINS} value={skin} onChange={setSkin} />
      <Swatches label="Cabelo" colors={HAIRS} value={hair} onChange={setHair} />
      <label>
        Corte
        <select value={hairStyle} onChange={(e) => setHairStyle(e.target.value as HairStyle)}>
          {Object.entries(HAIR_STYLE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <Swatches label="Roupa" colors={SHIRTS} value={shirt} onChange={setShirt} />
      <button className="primary">Colocar no aquário</button>
      {full && <p role="alert">O aquário está cheio.</p>}
    </form>
  );
}

export function App() {
  useRefresh(250);
  const selected = session.selectedId === null ? undefined : world.find(session.selectedId);
  return (
    <>
      <h1>Terrarium</h1>
      <CreateForm />
      <ResidentPanel resident={selected} />
      <CameraPanel />
      <PerformancePanel />
    </>
  );
}
