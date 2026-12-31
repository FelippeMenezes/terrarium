import Phaser from 'phaser';
import { createRoot } from 'react-dom/client';
import { AquariumScene } from './game/scene/AquariumScene.ts';
import { supports3D } from './game/webgl/supports3D.ts';
import { forceCanvas } from './session.ts';
import './style.css';
import { App } from './ui/App.tsx';

// Jogo e painel são vizinhos na página: o React nunca controla o canvas do Phaser.
new Phaser.Game({
  type: forceCanvas || !supports3D() ? Phaser.CANVAS : Phaser.AUTO,
  parent: 'game',
  // O cenário 3D aparece por trás deste canvas.
  transparent: true,
  // O jogo ocupa todo o espaço da janela; quem enquadra o mapa é a câmera.
  scale: { mode: Phaser.Scale.RESIZE },
  // O som é do próprio jogo (src/game/sound), mais leve que o do Phaser.
  audio: { noAudio: true },
  // Suaviza só bordas de polígonos, e aqui tudo é imagem: seria custo à toa. Além disso,
  // no OpenGL da NVIDIA (Linux) ele faz sumir partes da tela em alguns quadros.
  render: { antialiasGL: false },
  scene: AquariumScene,
});

createRoot(document.getElementById('ui')!).render(<App />);
