# Terrarium

Simulador dos **Reduzidos**, ou **Reds**: pessoas encolhidas que moram em um aquário na parede de uma casa. Você cria cada Red, escolhe a personalidade e a aparência, e acompanha a vida dele. Os ambientes estão sendo refeitos em tamanho real: por enquanto, o aquário tem três quartos, três salas de gerar energia, onde os Reds correm em rodas de hamster, três de tratamento de água, onde eles cuidam do filtro e do registro, e três cozinhas, onde pegam comida na geladeira, cozinham e a põem no buffet. As cozinhas também têm mesas para dois, onde os Reds comem o que pegam no buffet. O último andar é todo de salas de vidro, sem nada dentro. O resto são salas vazias, boa parte delas trancada e de luz apagada.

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
- **Arrastar um Red:** carrega uma imagem vermelha dele; solte-a em uma sala aberta, e ele larga o que está fazendo e vai para lá. Perto da borda da tela, o mapa anda sozinho. Esc desiste

## Decisões técnicas

- **As regras não conhecem o desenho.** A simulação (`src/sim`) é TypeScript puro, sem nada do navegador. Por isso dá para testá-la sozinha e, um dia, rodá-la em um servidor.
- **A simulação anda em passos fixos.** São 10 por segundo, seja qual for o FPS, e o desenho suaviza o movimento entre eles. Um PC lento mostra menos quadros, mas segue as mesmas regras.
- **O sorteio é repetível.** A mesma semente gera sempre a mesma história, o que torna os testes confiáveis.
- **A luz das salas vem pronta.** Ela é calculada uma vez, por uma ferramenta, e gravada na textura. O jogo não gasta a placa de vídeo com isso.
- **Há um plano B sem placa de vídeo.** Nesse caso, o jogo troca o 3D por imagens, com as mesmas regras. Ao abrir, ele fotografa cada Red já vestido, então toda roupa nova funciona nos dois modos.
- **Camisa e calça são skins.** São 6 corpos com o mesmo molde, então uma imagem de poucos kB veste todos eles. O corpo engorda um pouco sob o pano, para a roupa ter volume, e a cor é aplicada na hora. Só o calçado é um modelo 3D. O jogo baixa apenas o que alguém está usando.

## Tamanho das coisas

Um Red tem 10 cm de altura, e tudo no jogo é proporcional a ele. A régua é `CM`, em `src/sim/map.ts`: quantas unidades do mundo valem 1 cm. Para criar um objeto, meça o de verdade e multiplique.

- **Beliche:** caixa de smartphone, de 16 x 8,7 x 2,6 cm; o fundo é a cama de baixo e a tampa, a de cima
- **Armário do quarto, um por módulo, entre dois beliches:** caixas de creme dental achatadas, de 8,7 x 16 x 5 cm no total e uns 3 mm de grossura, com um palito de dente como cabideiro, cabides de clipe de papel e cabeças de alfinete como puxadores
- **Elevador:** cano de PVC de 100 mm
- **Roda de hamster:** 16 cm por dentro e 7 cm de largura, com engrenagens de 4 e 1 cm no meio, que giram um motorzinho de brinquedo
- **Carregador de pilhas:** 7 x 11,5 x 2,8 cm, com 4 pilhas AA de 5 cm; é mais alto que um Red
- **Paredes da sala de energia:** placas-mãe de computador, de uns 23 cm; o piso é pintado com tinta emborrachada preta, gasta por onde os Reds passam
- **Filtro de água:** garrafa PET de 500 ml de cabeça para baixo, com pedrinhas, areia, carvão e algodão, em uma torre de palitos de picolé
- **Bomba de água:** bomba de aquário de 11,2 cm, ligada a um cano de PVC de 25 mm que sai da parede; nele fica um registro de latão, com volante vermelho de 5 cm
- **Garrafa de água tratada:** de 500 ml, com 20 cm de altura
- **Bebedouro:** tampa de plástico de garrafa, de 3 cm, virada para cima e presa na garrafa de água, com uma ponta de caneta como bico e uma tachinha como botão
- **Banheiros das salas de água (1, 2 ou 3, conforme o tamanho dela):** cada um é uma garrafa PET de 500 ml, igual à de água, com uma porta recortada nela mesma, que corre em volta e tem uma placa azul com duas figuras. A água chega por um tubo de caneta que desce pela parede. Com a porta fechada, só se vê a sombra do Red, que se senta e depois toma banho
- **Paredes da sala de água:** azulejos de banheiro de 15 cm, também no piso, em azul; a prancheta dos Reds é um pedaço de papelão do tamanho de um selo
- **Geladeira:** mini cooler de porta vermelha, com gelo de verdade. É a exceção: o real tem 25,5 cm, mais que os 22 cm da sala, e por isso foi feito menor, com 13,8 cm de altura e 8,2 de largura
- **Fogão:** sanduicheira aberta, das pequenas, de um pão só (12,6 cm); em cima dela, uma frigideira de 4 cm e uma panelinha
- **Buffet da cozinha:** bancada de caixas de fósforo de cozinha, de 7,5 x 3,5 x 1,5 cm, uma por fileira, em 3 camadas; travessas de 3 cm com as mesmas comidas que os Reds cozinham (salsicha, queijo, tomate-cereja, cenoura e brócolis), e grampos de cabelo como pinças
- **Mesas da cozinha:** carretel de linha de madeira, de 4,5 cm; as cadeiras são rolhas de vinho cortadas ao meio, de 2,4 cm de altura e de largura
- **Comidas:** rodela de salsicha (1,9 cm), cubinho de queijo (1,3 cm), tomate-cereja (1,8 cm), rodela de cenoura (2 cm) e buquê de brócolis (2 cm)
- **Exaustor:** de aço, com venezianas, no tamanho de uma ventoinha pequena de computador (4 cm); fica em cima das portas e, na cozinha, também na parede do fundo
- **Relógio da cozinha:** relógio de pulso sem a pulseira, com caixa de 4,5 cm
- **Calendário da cozinha:** folhinha de ímã, de 5 x 6,5 cm
- **Prateleiras da cozinha grande:** dois pedaços de régua de madeira, de 9,2 x 3 cm, presos com palitos de fósforo
- **Paredes da cozinha:** azulejos de metrô brancos, de 24 x 6,5 cm, com rejunte escuro: cabem três fileiras e meia; o piso é de caquinhos de cerâmica
- **Cano de água contra incêndio:** tubos de caneta sextavada de 8 mm, emendados com tampas azuis; o sprinkler é a tampa borrifadora de um perfume, com anel de 15 mm
- **Sala:** 22 cm de altura e 42 cm de largura por módulo

## Criar uma roupa

1. Em `src/sim/wardrobe.ts`, dê um nome à peça, diga onde ela vai (em cima, embaixo ou nos pés) e escolha 3 cores.
2. Em `src/game/garments.ts`, defina o corte: folga, manga, barra, gola e estampa.
3. Em `src/labels.ts`, escreva o nome que aparece no painel.
4. Rode `npm run bake:skins -- nome-da-peca` (calçado: `bake:models`).

A manga, a barra e a perna só terminam nas alturas listadas em `HEMS` (`src/game/skinLayout.ts`), onde o modelo consegue formar a dobra. Para uma altura nova, acrescente o valor lá e rode também `npm run bake:models`.

Uma estampa ou um detalhe novo é pintado em `tools/bake/paint-skins.js`. Uma peça que não acompanha o corpo, como um vestido ou um chapéu, precisaria de um modelo próprio, como os calçados.

## Comandos

- `npm run dev`: abre o jogo em modo de desenvolvimento
- `npm test`: roda os testes
- `npm run build`: confere os tipos e gera a versão final em `dist/`
- `npm run preview`: serve a versão final para teste

Os comandos abaixo refazem a arte. Só são necessários se você mudar os modelos. Com exceção do primeiro, precisam do Chrome; os dois últimos, também de uma placa de vídeo:

- `npm run bake:models`: corpos, cabeças, cabelos e calçados em 3D (aceita nomes, como `-- sneakers`)
- `npm run bake:skins`: imagens das roupas (aceita nomes, como `-- pants shorts`)
- `npm run bake`: fotos de reserva, para navegadores sem WebGL nenhum
- `npm run bake:rooms`: salas 3D e as fotos do cenário, usadas sem placa de vídeo

## Opções na URL

- `?renderer=canvas`: força o modo sem placa de vídeo
- `?reds=100`: muda a população inicial (padrão de 200, máximo de 400)

## Organização

- `src/sim`: regras do jogo
  - `map.ts`: a régua do jogo e as medidas da grade de andares e casas
  - `layout.ts`: a planta do aquário; funde salas iguais e vizinhas (até 3 módulos), liga as portas e calcula os caminhos
  - `glassFloor.ts`: desce o último andar e põe em cima outro igual, de salas de vidro
  - `randomPlan.ts`: sorteia o aquário de demonstração, com um quarto de cada tamanho nos cantos, uma sala de energia de cada tamanho e salas vazias no resto, e tranca parte delas sem isolar nenhuma sala aberta; também troca salas vazias pelas de água e pelas cozinhas
  - `changing.ts`: o relógio da troca de roupa diante do armário
  - `toiletVisit.ts`: o relógio da ida ao banheiro
  - `food.ts`: as comidas e o tamanho real de cada uma
  - `wardrobe.ts`: corpos e roupas que existem, quem pode vestir e as cores
  - `furniture.ts`: os ambientes que existem, e o tamanho e o lugar de cada móvel
- `src/game`: desenho e cliques. O mundo 3D (`Scenery3D.ts`) usa WebGL direto; o Phaser 3 cuida da câmera, do mouse e do modo sem placa de vídeo
  - `House3D.ts`: parede da casa
  - `Tank3D.ts`: moldura, cascalho e o vidro entre os andares (`glass.ts` diz onde ficam as emendas)
  - `Walls3D.ts` e `Elevators3D.ts`: paredes com portas e elevadores
  - `Doors.ts`: quando cada porta abre e fecha
  - `pipeBrand.ts` e `PipePrints.ts`: a marca impressa nos canos
  - `ClosetDoors.ts`: quando as portas do armário (`closet` no código) abrem; `closetVisit.ts`: o salto, o giro e as portas no mesmo relógio; `Closets3D.ts` e `ClosetDrawings.ts` as desenham em 3D e em imagens; `closetBrand.ts` sorteia a marca de cada folha
  - `Wheels.ts`: o giro das rodas de hamster e das engrenagens; `Wheels3D.ts` e `WheelDrawings.ts` as desenham em 3D e em imagens
  - `Valves.ts`: o giro dos volantes da sala de água, no mesmo ritmo das mãos de quem os gira
  - `Fountain.ts`: o jato do bebedouro, que corre enquanto um Red aperta o botão
  - `Toilet.ts` e `toiletDoor.ts`: a porta do banheiro e quem está nele; `Toilets3D.ts` e `ToiletDrawings.ts` a desenham em 3D e em imagens
  - `Kitchen.ts`: a porta das geladeiras, a frigideira e a cor das comidas; `work.ts`: para que lado se vira quem usa cada lugar
  - `ResidentMotion.ts`: onde cada Red está e o que faz no quadro atual
  - `Carry.ts`: a imagem vermelha do Red que o cursor carrega, e o balanço dela
  - `Actor.ts` e `ResidentModels.ts`: o Red em 3D (`poses.ts` descreve os movimentos, e `skeleton.ts` é o esqueleto de 28 ossos)
  - `garments.ts`: o corte de cada roupa; `skinLayout.ts`: o molde, que diz que ponto da imagem veste que ponto do corpo
  - `ResidentSprites.ts` e `photoStudio.ts`: o Red em imagens, para PCs sem placa de vídeo, e o estúdio que as fotografa; `hands.ts` diz onde pôr a comida em cada foto
- `src/ui`: painel lateral, com React
- `src/session.ts`: liga as três partes
- `tools/bake`: ferramentas que geram a arte de `public/`

No código, um Red se chama `Resident`.
