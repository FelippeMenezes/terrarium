# Terrarium

Protótipo de um simulador de bonequinhos em um aquário, pensado para rodar em PCs velhos com Windows 7 (Chrome 109).

## Comandos

- `npm install`: instala as dependências
- `npm run dev`: abre o jogo em modo de desenvolvimento
- `npm test`: roda os testes da simulação
- `npm run build`: confere os tipos e gera a versão final em `dist/`
- `npm run bake:models`: gera de novo os modelos 3D dos bonecos (precisa de Chrome e placa de vídeo)
- `npm run bake`: gera de novo as fotos dos bonecos, usadas só em PCs sem placa de vídeo
- `npm run bake:rooms`: gera de novo as salas 3D (malha e textura) e os elevadores
- `npm run preview`: serve a versão final para teste

## Opções na URL

- `?renderer=canvas`: força o desenho sem placa de vídeo
- `?bonecos=100`: muda a população inicial (padrão de 100, máximo de 200)

## Controles

- Arrastar: anda pelo aquário
- Roda do mouse: aproxima e afasta
- Clicar em um boneco: seleciona

## Organização

- `src/sim`: regras do jogo, em TypeScript puro (`map.ts` define andares, salas e elevadores)
- `src/game`: desenho e cliques. O mundo 3D (`Scenery3D.ts`) usa WebGL direto; o Phaser 3 cuida da câmera, do mouse e do modo sem placa de vídeo
  - `ResidentMotion.ts`: onde cada morador está e o que faz no quadro atual
  - `Actor.ts` e `ResidentModels.ts`: o boneco em 3D (`poses.ts` e `skeleton.ts` são o esqueleto)
  - `ResidentSprites.ts`: o boneco em imagens, para PCs sem placa de vídeo
- `tools/bake`: modelos 3D dos bonecos e das salas; gera `public/models`, `public/characters` e `public/rooms`
- `src/ui`: painel lateral, com React
- `src/session.ts`: liga as três partes
