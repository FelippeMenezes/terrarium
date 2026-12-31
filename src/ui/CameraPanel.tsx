import { session } from '../session.ts';

/** Botões da câmera. O painel só deixa o pedido na `session`; quem move a câmera é o CameraControl, no desenho. */
export function CameraPanel() {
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
