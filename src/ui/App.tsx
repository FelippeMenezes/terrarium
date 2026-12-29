import { useEffect, useReducer, useState, type FormEvent } from 'react';
import {
  ACTIVITY_LABELS, BUILD_LABELS, CLOTHES_LABELS, GENDER_LABELS, HAIR_STYLE_LABELS, PERSONALITY_LABELS,
  SLOT_LABELS,
} from '../labels';
import { HAIRS, session, SKINS, world } from '../session';
import type { HairStyle, Personality, Resident } from '../sim/types';
import {
  type Build, type ClothesId, clothesFor, type DayOutfit, type Gender, type Slot, SLOTS, WARDROBE, type Worn,
} from '../sim/wardrobe';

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
    return <section><h2>Red</h2><p>Clique em um Red para ver como ele está. Para mandá-lo a outra sala, arraste-o até lá.</p></section>;
  }
  const doing = resident.state === 'doing';
  const [toBathroom, toRoom] = resident.running ? ['Correndo ao', 'Correndo para'] : ['Indo ao', 'Indo'];
  const clothes = resident.sentTo ? 'se vestir e sair' : resident.changing === 'nightwear' ? 'pôr o pijama' : 'se vestir';
  const status = resident.changing
    ? (doing ? `No banheiro, para ${clothes}` : resident.state === 'waiting'
      ? `Na fila do banheiro, para ${clothes}` : `${toBathroom} banheiro, para ${clothes}`)
    : `${doing ? 'Agora:' : toRoom} ${ACTIVITY_LABELS[resident.activity]}`;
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

function Choice<T extends string>(props: {
  label: string; options: Partial<Record<T, string>>; value: T; onChange: (value: T) => void;
}) {
  return (
    <label>
      {props.label}
      <select value={props.value} onChange={(e) => props.onChange(e.target.value as T)}>
        {Object.entries<string | undefined>(props.options).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </label>
  );
}

const firstColor = (item: ClothesId): Worn => ({ item, color: WARDROBE[item].colors[0] });

/** Escolhe a peça e a cor. Uma roupa nova no guarda-roupa aparece aqui sozinha. */
function ClothesChoice({ slot, gender, worn, onChange }: {
  slot: Slot; gender: Gender; worn: Worn; onChange: (worn: Worn) => void;
}) {
  const options = Object.fromEntries(clothesFor(slot, gender).map((id) => [id, CLOTHES_LABELS[id]]));
  return (
    <>
      <Choice<ClothesId>
        label={SLOT_LABELS[slot]} options={options} value={worn.item}
        onChange={(item) => onChange(firstColor(item))}
      />
      <Swatches
        label="Cor" colors={WARDROBE[worn.item].colors} value={worn.color}
        onChange={(color) => onChange({ ...worn, color })}
      />
    </>
  );
}

function CreateForm() {
  const [name, setName] = useState('');
  const [personality, setPersonality] = useState<Personality>('glutton');
  const [gender, setGender] = useState<Gender>('female');
  const [build, setBuild] = useState<Build>('athletic');
  const [skin, setSkin] = useState(SKINS[0]!);
  const [hair, setHair] = useState(HAIRS[0]!);
  const [hairStyle, setHairStyle] = useState<HairStyle>('short');
  const [outfit, setOutfit] = useState<DayOutfit>({
    top: firstColor('tee-basic'), bottom: firstColor('pants'), shoes: firstColor('flats'),
  });
  const [full, setFull] = useState(false);

  function changeGender(next: Gender) {
    setGender(next);
    // Troca só o que não serve no outro corpo.
    const fit = (slot: Slot): Worn => {
      const options = clothesFor(slot, next);
      return options.includes(outfit[slot].item) ? outfit[slot] : firstColor(options[0]!);
    };
    setOutfit({ top: fit('top'), bottom: fit('bottom'), shoes: fit('shoes') });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const look = { gender, build, skin, hair, hairStyle, outfit };
    const resident = world.add({ name: trimmed, personality, look });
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
      <Choice label="Personalidade" options={PERSONALITY_LABELS} value={personality} onChange={setPersonality} />
      <Choice label="Gênero" options={GENDER_LABELS} value={gender} onChange={changeGender} />
      <Choice label="Corpo" options={BUILD_LABELS} value={build} onChange={setBuild} />
      <Swatches label="Pele" colors={SKINS} value={skin} onChange={setSkin} />
      <Choice label="Corte de cabelo" options={HAIR_STYLE_LABELS} value={hairStyle} onChange={setHairStyle} />
      <Swatches label="Cor do cabelo" colors={HAIRS} value={hair} onChange={setHair} />
      {SLOTS.map((slot) => (
        <ClothesChoice
          key={slot} slot={slot} gender={gender} worn={outfit[slot]}
          onChange={(worn) => setOutfit({ ...outfit, [slot]: worn })}
        />
      ))}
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
