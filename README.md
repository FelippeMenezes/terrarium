# Terrarium

Simulador dos **Reduzidos**, ou **Reds**: pessoas encolhidas que moram em um aquário na parede de uma casa. Você cria cada Red, escolhe a personalidade e a aparência, e acompanha a vida dele. Os ambientes estão sendo refeitos em tamanho real: por enquanto, o aquário só tem quartos.

![Salas do aquário, com os Reds e o elevador](docs/terrarium.webp)

É um jogo 3D que roda no navegador, pensado para PCs antigos (Windows 7, com o Chrome 109). Por enquanto é um protótipo: não tem servidor nem salva o jogo, e ainda não foi testado em um PC antigo de verdade.

**Feito com:** TypeScript, WebGL, Phaser 3, React e Vite.

## Como rodar

Você precisa do [Node.js](https://nodejs.org) em uma versão LTS, a partir da 22.18.

```sh
npm install
npm run dev
```

Depois, abra <http://localhost:5173>.

## Controles

- **Arrastar:** anda pelo aquário
- **Roda do mouse:** aproxima e afasta
- **Clicar em um Red:** mostra como ele está

## Decisões técnicas

- **As regras não conhecem o desenho.** A simulação (`src/sim`) é TypeScript puro, sem nada do navegador. Por isso dá para testá-la sozinha e, um dia, rodá-la em um servidor.
- **A simulação anda em passos fixos.** São 10 por segundo, seja qual for o FPS, e o desenho suaviza o movimento entre eles. Um PC lento mostra menos quadros, mas segue as mesmas regras.
- **O sorteio é repetível.** A mesma semente gera sempre a mesma história, o que torna os testes confiáveis.
- **A luz das salas vem pronta.** Ela é calculada uma vez, por uma ferramenta, e gravada na textura. O jogo não gasta a placa de vídeo com isso.
- **Há um plano B sem placa de vídeo.** Nesse caso, o jogo troca o 3D por imagens prontas, com as mesmas regras.

## Tamanho das coisas

Um Red tem 10 cm de altura, e tudo no jogo é proporcional a ele. A régua é `CM`, em `src/sim/map.ts`: quantas unidades do mundo valem 1 cm. Para criar um objeto, meça o de verdade e multiplique.

- **Beliche:** caixa de smartphone, de 16 x 8,7 x 2,6 cm; o fundo é a cama de baixo e a tampa, a de cima
- **Elevador:** cano de PVC de 100 mm
- **Sala:** 22 cm de altura e 42 cm de largura por módulo
- **Tomada e interruptor:** 7,5 x 12 cm, a 40 cm e a 1,30 m do piso da casa

## Comandos

- `npm run dev`: abre o jogo em modo de desenvolvimento
- `npm test`: roda os testes
- `npm run build`: confere os tipos e gera a versão final em `dist/`
- `npm run preview`: serve a versão final para teste

Os comandos abaixo refazem a arte. Só são necessários se você mudar os modelos, e precisam do Chrome e de uma placa de vídeo:

- `npm run bake:models`: modelos 3D dos Reds
- `npm run bake`: fotos dos Reds, usadas sem placa de vídeo
- `npm run bake:rooms`: salas 3D e as fotos do cenário, usadas sem placa de vídeo

## Opções na URL

- `?renderer=canvas`: força o modo sem placa de vídeo
- `?reds=100`: muda a população inicial (padrão de 100, máximo de 200)

## Organização

- `src/sim`: regras do jogo
  - `map.ts`: a régua do jogo e as medidas da grade de andares e casas
  - `layout.ts`: a planta do aquário; funde salas iguais e vizinhas (até 3 módulos), liga as portas e calcula os caminhos
  - `randomPlan.ts`: sorteia o aquário de demonstração
  - `furniture.ts`: os ambientes que existem, e o tamanho e o lugar de cada móvel
- `src/game`: desenho e cliques. O mundo 3D (`Scenery3D.ts`) usa WebGL direto; o Phaser 3 cuida da câmera, do mouse e do modo sem placa de vídeo
  - `House3D.ts`: parede da casa
  - `Tank3D.ts`: moldura, cascalho e o vidro entre os andares
  - `Walls3D.ts` e `Elevators3D.ts`: paredes com portas e elevadores
  - `Doors.ts`: quando cada porta abre e fecha
  - `Closets3D.ts` e `Curtains.ts`: o closet e a cortina dele
  - `ResidentMotion.ts`: onde cada Red está e o que faz no quadro atual
  - `Actor.ts` e `ResidentModels.ts`: o Red em 3D (`poses.ts` e `skeleton.ts` são o esqueleto)
  - `ResidentSprites.ts`: o Red em imagens, para PCs sem placa de vídeo
- `src/ui`: painel lateral, com React
- `src/session.ts`: liga as três partes
- `tools/bake`: ferramentas que geram a arte de `public/`

No código, um Red se chama `Resident`.
