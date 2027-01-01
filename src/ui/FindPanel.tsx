import { type FormEvent, useState } from 'react';
import { session, world } from '../session.ts';
import type { Resident } from '../sim/types.ts';
import { findByName } from './findByName.ts';
import { statusOf } from './statusOf.ts';

/** Procura um Red pelo nome. Ao escolher um, ele fica selecionado, e a câmera vai até ele e o segue. */
export function FindPanel() {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  // Com a lista fechada não há o que procurar: o painel é refeito 4 vezes por segundo
  const found = open ? findByName(world.residents, text) : [];

  function choose({ id }: Resident) {
    session.selectedId = id;
    session.cameraRequest = { follow: id };
    setText('');
    setOpen(false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (found[0]) choose(found[0]);
  }

  return (
    <form
      className="find"
      onSubmit={submit}
      onKeyDown={({ key }) => { if (key === 'Escape') setOpen(false); }}
      // Fecha quando o foco sai da busca, e não quando passa do campo para um nome da lista
      onBlur={({ currentTarget, relatedTarget }) => { if (!currentTarget.contains(relatedTarget)) setOpen(false); }}
    >
      <h2>Encontrar alguém</h2>
      <label>
        Nome
        <input
          type="search" value={text} placeholder="Digite ou escolha na lista" autoComplete="off"
          onFocus={() => setOpen(true)}
          // Depois de escolher alguém o campo continua com o foco: clicar nele de novo precisa reabrir a lista
          onClick={() => setOpen(true)}
          onChange={(e) => { setText(e.target.value); setOpen(true); }}
        />
      </label>
      {open && (
        // Segurar a barra de rolagem tiraria o foco do campo, e a lista se fecharia na mão do jogador
        <ul className="found" aria-label="Reds encontrados" onMouseDown={(e) => e.preventDefault()}>
          {found.map((resident) => (
            <li key={resident.id}>
              <button type="button" onClick={() => choose(resident)}>
                {resident.name}
                <small>{statusOf(resident)}</small>
              </button>
            </li>
          ))}
          {found.length === 0 && <li className="nobody">Ninguém com esse nome.</li>}
        </ul>
      )}
    </form>
  );
}
