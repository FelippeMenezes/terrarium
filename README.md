# Terrarium

Protótipo de um simulador dos **Reduzidos**, ou **Reds**: pessoas encolhidas que moram em um aquário na parede de uma casa. É pensado para rodar em PCs velhos com Windows 7 (Chrome 109).

## Comandos

- `npm install`: instala as dependências
- `npm run dev`: abre o jogo em modo de desenvolvimento
- `npm test`: roda os testes da simulação
- `npm run build`: confere os tipos e gera a versão final em `dist/`
- `npm run bake:models`: gera de novo os modelos 3D dos Reds (precisa de Chrome e placa de vídeo)
- `npm run bake`: gera de novo as fotos dos Reds, usadas só em PCs sem placa de vídeo
- `npm run bake:rooms`: gera de novo as salas 3D (malha e textura) e as imagens das salas, dos elevadores e do cascalho para PCs sem placa de vídeo
- `npm run preview`: serve a versão final para teste

## Opções na URL

- `?renderer=canvas`: força o desenho sem placa de vídeo
- `?reds=100`: muda a população inicial (padrão de 100, máximo de 200)

## Controles

- Arrastar: anda pelo aquário
- Roda do mouse: aproxima e afasta
- Clicar em um Red: seleciona

## Organização

- `src/sim`: regras do jogo, em TypeScript puro (`map.ts` define andares, salas e elevadores)
- `src/game`: desenho e cliques. O mundo 3D (`Scenery3D.ts`) usa WebGL direto; o Phaser 3 cuida da câmera, do mouse e do modo sem placa de vídeo
  - `House3D.ts`, `Tank3D.ts`, `Walls3D.ts` e `Elevators3D.ts`: parede da casa, moldura com cascalho, paredes com portas e elevadores, em 3D e sem imagens
  - `ElevatorDoors.ts`: quando cada porta de elevador abre e fecha
  - `ResidentMotion.ts`: onde cada Red está e o que faz no quadro atual
  - `Actor.ts` e `ResidentModels.ts`: o Red em 3D (`poses.ts` e `skeleton.ts` são o esqueleto)
  - `ResidentSprites.ts`: o Red em imagens, para PCs sem placa de vídeo
- `tools/bake`: modelos 3D dos Reds e das salas; gera `public/models`, `public/characters` e `public/rooms`
- `src/ui`: painel lateral, com React
- `src/session.ts`: liga as três partes

No código, um Red se chama `Resident`.
