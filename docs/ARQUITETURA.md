# Guia da arquitetura

Este guia explica como o Terrarium funciona por dentro. Não é preciso saber programar jogos para lê-lo: os termos técnicos estão explicados no [vocabulário](#vocabulário), no fim.

## A ideia central

O jogo é dividido em três partes que quase não se conhecem:

- **Simulação (`src/sim`):** as regras. Decide quem come, quem cozinha e por onde cada Red anda. Não sabe que existe uma tela.
- **Desenho (`src/game`):** olha para a simulação e mostra o que está acontecendo. Não decide nada.
- **Painel (`src/ui`):** os botões e o formulário ao lado do jogo.

O arquivo `src/session.ts` é o ponto de encontro. O desenho e o painel leem o mesmo `world` (o mundo) e trocam recados pela `session`: por exemplo, o painel escreve ali "siga este Red", e a câmera atende no próximo quadro.

**Por que separar?** Regras sem tela podem ser testadas em segundos, sem abrir o navegador. E, se um dia o jogo tiver servidor, a simulação roda lá sem mudar nada.

## O que acontece a cada quadro

A tela é redesenhada umas 60 vezes por segundo. Em cada uma, `AquariumScene.update` faz, nesta ordem:

1. **Avança a simulação** (`world.step`), sempre em passos de 0,1 segundo. Um computador lento mostra menos quadros, mas as regras são as mesmas.
2. **Move a câmera** (`CameraControl`) e quem estiver na ponta do cursor (`Hand`).
3. **Calcula onde cada Red aparece** (`ResidentMotion`). Como a simulação dá só 10 passos por segundo, o desenho mostra um ponto entre o passo anterior e o atual. É por isso que os campos têm um par, como `x` e `previousX`.
4. **Toca os passos** de quem pisou neste quadro, se a câmera estiver perto (`Sounds`).
5. **Mexe portas e máquinas** (`Doors`, `ClosetDoors` e `Machinery`).
6. **Desenha**, em um dos dois modos.

## Os dois modos de desenho

- **3D (`game/world3d`):** o normal, com a placa de vídeo.
- **Imagens (`game/images`):** para computadores sem placa de vídeo. O cenário são fotos prontas, e cada Red é fotografado, já vestido, quando o jogo abre.

Os dois mostram a mesma coisa, porque o que decide movimento e pose fica fora deles, em `game/mechanisms` e `game/residents`. `AquariumMap` escolhe o modo, e o resto do jogo não precisa saber qual está valendo.

## Pastas

### `src/sim`: as regras

- `aquarium/`: o prédio. `map.ts` tem as medidas; `layout.ts` lê a planta e calcula salas, portas e caminhos; `randomPlan.ts` sorteia uma planta; `glassFloor.ts` faz o andar de vidro; `openSpace.ts` troca por vãos de vidro as salas trancadas que sobram e os elevadores que não fazem falta; `entrance.ts` põe a sala por onde os Reds chegam; `readPlan.ts` lê plantas escritas como texto, para os testes
- `furniture/`: o tamanho e o lugar de cada móvel, um arquivo por ambiente, em centímetros de verdade. O do depósito é `storage.ts`, e o do ambiente clínico, `clinic.ts`, e o do laboratório, `lab.ts`: quem trabalha nos três segue `world/workRounds.ts`. O da sala de localização é `radarRoom.ts`: nela ninguém trabalha. O da fábrica de armas é `factory.ts`: quem trabalha nela segue `world/shiftRoutine.ts`, a troca de postos em grupo. O do ateliê, com a mesma rotina, é `atelier.ts`, e o da academia, `gym.ts`, em que cada módulo tem a sua dupla. O do estande de tiro é `range.ts`: cada um fica na sua raia, pela regra dos postos, e `world/rangeRoutine.ts` só conta as rodadas. O da sala de cardio é `cardio.ts`, com a mesma regra dos postos, e `world/cardioRoutine.ts` só conta as séries. O da sala de circuito é `circuit.ts`, com o rodízio da academia, e `world/tires.ts` guarda de que lado o pneu está. `modules.ts` diz em que tamanhos cada ambiente existe (`sizesOf`) e qual só pode aparecer uma vez (`isUnique`), e o `Layout` recusa a planta que não obedecer. `ownPaths.ts` junta os lugares a que só se chega contornando um móvel
- `residents/`: o que um Red pode ser, vestir e comer, as habilidades dele (`attributes.ts`), o jeito dele (`mood.ts`), as armas (`weapons.ts`: as medidas e o lugar de cada mão) e os relógios do banheiro e do casal no quarto (`romance.ts`)
- `world/`: a vida deles. `World.ts` é a porta de entrada; `settings.ts` tem os números que ditam o ritmo; os outros arquivos cuidam de um assunto cada (caminhada, chegada pela tampa da entrada, passatempos de quem está à toa, cozinha, postos de trabalho, troca de postos da fábrica, do ateliê, da academia e da sala de circuito, rodadas de tiro, séries da sala de cardio, casal no quarto...)
- `random.ts`: o sorteio com semente

### `src/game`: o desenho

- `scene/`: o laço do jogo, a câmera e a mão do jogador
- `residents/`: o corpo, as animações (`poses/`, um arquivo por assunto), o esqueleto, as roupas e a forma das armas (`weaponShapes.ts`, uma lista de peças que a ferramenta de arte também lê)
- `mechanisms/`: o que se mexe no cenário, só na aparência: portas, rodas, volantes, geladeiras, a tampa da entrada, o raio do laboratório, o robô e o drone da fábrica (`factoryMachines.ts`), a tesoura, a máquina de costura e as luzes do ateliê (`atelierMachines.ts`), a barra e o puxador da academia (`gymMachines.ts`), os alvos do estande de tiro (`rangeMachines.ts`), a esteira e a bicicleta da sala de cardio (`cardioMachines.ts`), a corda e o pneu da sala de circuito (`circuitMachines.ts`). As peças feitas de bastões e caixas herdam de `SolidBuilder.ts`, e `world3d/Solids3D.ts` as desenha
- `scenery/`: medidas e cores do cenário que os dois modos dividem
- `world3d/`: cada parte do mundo em 3D
- `images/`: cada parte do mundo em fotos
- `sound/`: os sons. `hearing.ts` calcula o quanto se ouve; `footsteps.ts` percebe cada pisada; `Speaker.ts` fala com o som do navegador; `Sounds.ts` liga os três
- `webgl/`: as ferramentas básicas para falar com a placa de vídeo

### O resto

- `src/ui/`: um arquivo por seção do painel, e os campos do formulário em `fields/`
- `src/setup/`: o aquário e os Reds que já estão lá ao abrir, e as opções do endereço
- `src/labels.ts`: todos os nomes que o jogador lê
- `tools/bake/`: programas que geram a arte de `public/`. Não vão para o site
- `public/`: a arte pronta e o `.htaccess`, com a segurança do servidor

## Onde mexer para...

- **mudar o ritmo do jogo:** `src/sim/world/settings.ts`
- **mudar de quanto em quanto tempo chega um Red:** `ARRIVAL_SECONDS`, em `src/sim/world/settings.ts`; como ele entra, em `arrivals.ts`
- **mudar o que um Red à toa faz:** `src/sim/world/chooseActivity.ts`
- **mudar quem sai de uma sala de trabalho cheia:** `whoLeaves`, em `src/sim/world/workPosts.ts`
- **mudar de que distância se ouve, ou quanto o som foca no centro:** `ZOOM` e `FOCUS`, em `src/game/sound/hearing.ts`
- **trocar o som de um calçado:** `tools/bake/recordings/`, e depois `npm run bake:sounds`
- **criar uma roupa:** veja o README
- **mudar o Uniforme de todo Red:** o desenho, em `uniform` (`tools/bake/paint-skins.js`); a cor, em `UNIFORM_COLOR` (`src/game/residents/garments.ts`); o que se veste ao chegar, em `UNIFORM` (`src/sim/residents/wardrobe.ts`)
- **mudar que habilidade combina com que trabalho, e decide quem sai:** `WORK_ATTRIBUTE`, em `src/sim/residents/mood.ts`
- **mudar um texto do painel:** `src/labels.ts` ou `src/ui/`
- **mudar o tamanho de um móvel:** `src/sim/furniture/`, e depois `npm run bake:rooms`

## Decisões de desempenho

O jogo é pensado para computadores antigos. Estas são as regras que o mantêm leve:

- **A luz das salas vem gravada na imagem.** Nenhuma sombra de cenário é calculada durante o jogo.
- **O que está fora da tela não é desenhado nem animado.**
- **Nada de criar objetos a cada quadro.** O navegador precisa parar para jogar fora o que não se usa mais, e isso causa engasgos. Listas e imagens são reaproveitadas (veja `ImagePool`).
- **De longe, as salas viram uma foto** enquanto a câmera está parada (`FarPhoto`).
- **Roupas são baixadas só quando alguém as veste.**
- **Som que ninguém ouviria não toca**, e de longe o sistema de som é desligado (`Speaker`).
- **As bibliotecas ficam em arquivos à parte.** Quem já abriu o jogo não as baixa de novo a cada atualização.

## Vocabulário

- **Red (`Resident`):** uma das pessoas encolhidas. No código o nome é `Resident`, porque `Red` se confundiria com a cor.
- **VALORES (`Attributes`):** as sete habilidades de um Red: Vigor, Agilidade, Lábia, Observação, Raciocínio, Estamina e Sorte.
- **Jeito (`Mood`):** saudável, cansado, exausto ou insatisfeito. Sai da energia e do trabalho, e muda a animação e o rosto.
- **Quadro (*frame*):** uma imagem da tela. **FPS** é quantas aparecem por segundo.
- **Módulo:** o tamanho da menor sala. As salas têm 1, 2 ou 3.
- **Casa (*cell*):** a menor divisão de um andar. Um elevador ocupa 1, e um módulo, 3.
- **Vão (*hall*):** um espaço só de vidro, de qualquer largura, sempre trancado. Não tem foto nem malha prontas: é desenhado por código (`game/scenery/glassHall.ts`).
- **Lugar (*spot*):** o que só um Red usa por vez, como uma cadeira ou uma roda.
- **Planta (*plan*):** a lista de peças do aquário. O **`Layout`** é a planta já entendida, com portas e caminhos.
- **Semente (*seed*):** o número de que todo sorteio sai. A mesma semente dá sempre a mesma história.
- **Malha (*mesh*):** uma forma 3D feita de triângulos. **Vértice** é cada canto deles.
- **Textura:** uma imagem guardada na placa de vídeo, colada em cima de uma malha.
- **Shader:** um programa pequeno que roda na placa de vídeo e decide o lugar e a cor de cada ponto.
- **WebGL:** o jeito de o navegador falar com a placa de vídeo.
- **Uniforme (`UNIFORM`):** o macacão vermelho que todo Red veste por baixo da roupa. Na roupa de um Red, `null` em cima ou embaixo quer dizer "só o Uniforme".
- **Skin:** a imagem de uma roupa, vestida no corpo pelo shader.
- **Folha (*sheet*):** uma imagem com muitas fotos lado a lado, uma para cada momento de uma animação.
- **Voz (de som):** um dos sons que tocam ao mesmo tempo. São no máximo 8.
- **Bake:** preparar a arte antes, com calma, para o jogo só ter de mostrá-la.
- **CSP (política de conteúdo):** a lista do que o navegador pode carregar em uma página. O que não está nela é recusado.
