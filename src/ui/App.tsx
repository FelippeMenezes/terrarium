import { session, world } from '../session.ts';
import { ArrivalPanel } from './ArrivalPanel.tsx';
import { CameraPanel } from './CameraPanel.tsx';
import { CreateForm } from './CreateForm.tsx';
import { FindPanel } from './FindPanel.tsx';
import { PerformancePanel } from './PerformancePanel.tsx';
import { ResidentPanel } from './ResidentPanel.tsx';
import { SoundPanel } from './SoundPanel.tsx';
import { useRefresh } from './useRefresh.ts';

/** De quanto em quanto tempo o painel relê a simulação: 4 vezes por segundo. */
const REFRESH_MS = 250;

/** O painel lateral inteiro. Não guarda cópia do jogo: relê o `world` a cada atualização. */
export function App() {
  useRefresh(REFRESH_MS);
  const selected = session.selectedId === null ? undefined : world.find(session.selectedId);
  return (
    <>
      <h1>Terrarium</h1>
      <FindPanel />
      <CreateForm />
      <ArrivalPanel />
      <ResidentPanel resident={selected} />
      <CameraPanel />
      <SoundPanel />
      <PerformancePanel />
    </>
  );
}
