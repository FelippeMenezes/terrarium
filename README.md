# Terrarium

Você inventou uma arma que encolhe pessoas, mas não sabe como fazê-las voltar ao normal. Enquanto não descobre, quem você encolhe no dia a dia (vizinhos, policiais, políticos, bombeiros, professores, atendentes, cientistas...) vai morar no seu aquário, e precisa sustentá-lo.

Simulador dos **Reduzidos**, ou **Reds**: pessoas encolhidas que moram em um aquário na parede de uma casa. Você cria cada Red, escolhe as habilidades e a aparência, e acompanha a vida dele. Os ambientes estão sendo refeitos em tamanho real: por enquanto, o aquário tem três quartos, três salas de gerar energia, onde os Reds correm em rodas de hamster, três de tratamento de água, onde eles cuidam do filtro e do registro, e três cozinhas, onde pegam comida na geladeira, cozinham e a põem no buffet. As cozinhas também têm mesas para dois, onde os Reds comem o que pegam no buffet. Há também três depósitos, com armários e gavetas para roupas, armas e bugigangas. Os itens ainda não existem, mas os Reds já trabalham lá: abrem uma gaveta, um armário e um compartimento, sentam-se à mesa, escrevem e recomeçam, dois por módulo. Em três ambientes clínicos, os Reds pesquisam a saúde deles, em rodízio, dois por módulo: olham as cartelas de remédio, pensam diante do relógio e do esqueleto de estudo e escrevem à mesa. Em três laboratórios de tecnologia, também em rodízio, dois por módulo, eles analisam o computador quântico, pensam diante do telão, põem óculos de proteção e levam no peito o raio do protótipo que deveria fazê-los crescer. Há ainda uma sala de localização de novos Reds, só uma no aquário, com um radar de enfeite, onde eles ficam à toa. E há uma fábrica de armas, sempre grande, onde seis Reds se revezam em seis postos, 5 segundos em cada um, em volta de uma impressora 3D parada no meio de um robô: montam um arco, cuidam das armas de verdade e das futuristas, treinam socos com um robô que se esquiva e pilotam um drone. Do mesmo jeito funciona o ateliê, também sempre grande, onde seis Reds fazem roupas, armaduras e trajes: cortam o pano com uma tesoura, costuram em uma máquina em tamanho real, martelam uma peça de armadura, acendem um traje tecnológico, desenham novas roupas e ajustam um uniforme. Em três academias, os Reds treinam em duplas, uma por módulo, e trocam de aparelho a cada 5 segundos: um agacha com um prego e tampinhas de garrafa nas costas, e o outro puxa uma pilha de borrachas, que no fim o ergue do chão. Em três estandes de tiro, dois Reds por módulo atiram em cartões de visita com uma silhueta: um com um rifle de pregador de roupa, o outro com um arco. Em três salas de cardio, dois Reds por módulo treinam o fôlego, cada um sempre no mesmo aparelho: um corre em uma esteira, e o outro pedala em uma bicicleta ergométrica. E em três salas de circuito, dois Reds por módulo treinam a agilidade e trocam de exercício a cada 5 segundos: um faz ondas com uma corda, e o outro joga um pneu para a frente, que fica onde caiu até a vez seguinte. No canto de baixo, à esquerda, fica a entrada, de vidro. O último andar é um vão só, também de vidro, sem divisórias, e há outros vãos iguais espalhados pelo aquário, na penumbra, onde ninguém entra. O resto são salas vazias, três delas trancadas e de luz apagada, uma de cada tamanho.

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
- **Encontrar alguém (no alto do painel):** abre a lista de todos os Reds; digite parte do nome, com ou sem acento, e escolha um, ou aperte Enter para ficar com o primeiro. A câmera vai até ele e o segue
- **Arrastar um Red:** carrega uma imagem vermelha dele; solte-a em uma sala aberta, e ele larga o que está fazendo e vai para lá. Perto da borda da tela, o mapa anda sozinho. Esc desiste

## Som

Aproxime a câmera para ouvir os passos dos Reds no piso de madeira. O som segue o centro da tela: quem está no meio se ouve bem, quem está em volta, baixinho e do lado em que aparece, e de longe não se ouve nada. O volume fica no painel, e zero é mudo. O navegador só libera o som depois do primeiro clique na página.

Cada calçado tem o seu som. São gravações de verdade, de GiocoSound, com licença CC0 (uso livre): [sapatilha](https://freesound.org/people/giocosound/sounds/421148/), [chinelo](https://freesound.org/people/giocosound/sounds/421153/) e [tênis](https://freesound.org/people/giocosound/sounds/421152/). O jogo usa 8 versões levemente diferentes de cada uma, para os passos não soarem repetidos.

## Como os Reds chegam

A entrada tem, na parede da esquerda, uma tampa de pote de biscoito. A cada 5 minutos ela se desenrosca, alguém que você encolheu entra a pé, e ela se fecha. Quem você cria no painel passa pela mesma tampa, na hora. O painel mostra quanto falta para a próxima chegada. Com 400 Reds o aquário está cheio, e ninguém mais entra.

## VALORES

Cada Red tem sete habilidades, inspiradas no S.P.E.C.I.A.L. do Fallout: **V**igor, **A**gilidade, **L**ábia, **O**bservação, **R**aciocínio, **E**stamina e **S**orte.

- Ao criar um Red, você reparte 8 pontos: até 2 em cada habilidade, e só duas podem ter 2. Com o tempo, cada uma poderá chegar a 10.
- Todo Red chega no nível 1, e o máximo é 99.
- Por enquanto, não há como subir de nível, e os pontos só dizem de que trabalho o Red gosta e quem dá a vez em uma sala de trabalho cheia.

## À toa e trabalhando

- **Todo Red começa à toa.** Sozinho, ele varia, por sorteio, entre ir ao banheiro, beber no bebedouro e comer: pega a comida no buffet e se senta à mesa ao lado dele. Se estiver tudo ocupado, fica parado ou passeia.
- **Trabalhar é ordem sua.** Arraste um Red até uma sala de energia, e ele corre na primeira roda livre. Na de água, ele gira o primeiro registro ou, se estiver ocupado, analisa o filtro ao lado com a prancheta, e assim por diante. No ambiente clínico, dois Reds se revezam: olham as cartelas de remédio, pensam diante do relógio e do esqueleto, sentam-se à mesa, escrevem e recomeçam. Os lugares se enchem da esquerda para a direita, e ele fica no dele até você o mandar para outra sala.
- **Sala cheia:** na de energia, quem tem menos Vigor sai e volta a ficar à toa; na de água, quem tem menos Observação; na cozinha, menos Agilidade. No depósito e no ambiente clínico, que ainda não têm uma habilidade, vale o total de pontos. No empate, sai quem tem menos pontos no total; se ainda empatar, um deles, por sorteio.
- **Quarto:** quem você manda para lá fica à toa sem sair, até ir para outra sala. Se houver alguém do gênero oposto, os dois conversam, se beijam e vão para a cama de baixo livre mais à esquerda. A cortina se fecha, saem corações por 5 segundos, e ela sai grávida. Grávida, ela não corre mais: anda devagar, com a mão nas costas.
- **Cozinha:** quem você manda para lá repete o ciclo sem parar: pega comida na geladeira, cozinha e põe no buffet. São dois por módulo, sempre em ações opostas, para um não esperar o outro. Só se vai ao módulo seguinte quando o anterior já tem dois. Quem vem comer se serve pelo lado do buffet, sem atrapalhar.

## O jeito de cada Red

Como o Red anda, corre e espera, e a cara que ele faz, dependem de como ele está:

- **Saudável:** com mais de 75% de energia
- **Cansado:** entre 25% e 75%
- **Exausto:** com menos de 25%; anda e corre 20% mais devagar, se arrastando, e para com as mãos nos joelhos, para tomar fôlego
- **Insatisfeito:** enquanto trabalha em algo que não combina com a maior habilidade dele. Vigor combina com gerar energia; Agilidade, com cozinhar; Observação, com tratar a água. No empate, valem todas as maiores. O exausto não fica insatisfeito

Os corpos robustos somam um jeito próprio a qualquer um deles. A energia ainda não sobe nem desce. Dos Reds que já estão no aquário, um quarto começa exausto, um quarto bem disposto e metade no meio; os que você cria chegam com ela cheia.

## Decisões técnicas

- **As regras não conhecem o desenho.** A simulação (`src/sim`) é TypeScript puro, sem nada do navegador. Por isso dá para testá-la sozinha e, um dia, rodá-la em um servidor.
- **A simulação anda em passos fixos.** São 10 por segundo, seja qual for o FPS, e o desenho suaviza o movimento entre eles. Um PC lento mostra menos quadros, mas segue as mesmas regras.
- **O sorteio é repetível.** A mesma semente gera sempre a mesma história, o que torna os testes confiáveis.
- **A luz das salas vem pronta.** Ela é calculada uma vez, por uma ferramenta, e gravada na textura. O jogo não gasta a placa de vídeo com isso.
- **Há um plano B sem placa de vídeo.** Nesse caso, o jogo troca o 3D por imagens, com as mesmas regras. Ao abrir, ele fotografa cada Red já vestido, então toda roupa nova funciona nos dois modos.
- **O som que não se ouviria não é tocado.** Antes de cada passo, o jogo calcula o volume dele pela distância da câmera e do centro da tela. Só tocam até 8 sons ao mesmo tempo, 3 deles guardados para o centro, e de longe o sistema de som é desligado.
- **Todo Red veste o Uniforme.** É um macacão vermelho, de uma peça só, com uma listra branca de cada lado, da manga até a gola e da perna até a axila, e tênis branco. Funciona como uma segunda pele: qualquer roupa vai por cima, e ele aparece onde ela não cobre. A única exceção é a Aninha.
- **Camisa e calça são skins.** São 6 corpos com o mesmo molde, então uma imagem de poucos kB veste todos eles. O corpo engorda um pouco sob o pano, para a roupa ter volume, e a cor é aplicada na hora. Só o calçado é um modelo 3D. O jogo baixa apenas o que alguém está usando.

## Tamanho das coisas

Um Red tem 10 cm de altura, e tudo no jogo é proporcional a ele. A régua é `CM`, em `src/sim/aquarium/map.ts`: quantas unidades do mundo valem 1 cm. Para criar um objeto, meça o de verdade e multiplique.

- **Beliche:** caixa de smartphone, de 16 x 8,7 x 2,6 cm; o fundo é a cama de baixo e a tampa, a de cima; a cortina da de baixo é um retalho de pano de prato
- **Armário do quarto, um por módulo, entre dois beliches, sempre entreaberto:** caixas de creme dental achatadas, de 8,7 x 16 x 5 cm no total e uns 3 mm de grossura, com um palito de dente como cabideiro, cabides de clipe de papel e cabeças de alfinete como puxadores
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
- **Gaveteiro de roupas do depósito:** 12 caixas de fósforo de cozinha, em 4 camadas, com percevejos como puxadores
- **Escritório do depósito, um por módulo:** mesa de blocos de montar, de 9,6 x 4,8 cm (12 x 6 pinos), cadeira de palitos de picolé cortados e um pedaço de folha de caderno
- **Armário de armas do depósito:** duas latas pequenas de sardinha em pé, uma de tomate e outra de ervas, de 9,4 x 6 x 2,1 cm; uma fechada com cadeado de mala, e a outra, que os Reds abrem, com palitos de dente atravessados
- **Compartimentos de bugigangas do depósito:** três porta-comprimidos semanais, de 15 x 3,4 x 2,4 cm, um em cima do outro, no chão
- **Paredes do depósito:** painel perfurado de oficina, com um furo a cada 2,56 cm e ganchos vazios
- **Maca do ambiente clínico:** de palitos de madeira, com 14 cm, pés em X, grades e rodas de carrinho de 1,3 cm; ao lado, dois soros pendurados em um cotonete de coleta de 9,5 cm
- **Foco de luz do ambiente clínico:** lanterna de bolso de uns 8,5 cm, presa ao teto por dois clipes de papel e um pedaço de esparadrapo, e ligada aos fios vermelhos do teto
- **Frascos do ambiente clínico:** um pote de multivitamínico, de 9,5 cm de altura, e um vidro âmbar de antibiótico, de 11,5 cm
- **Esqueleto de estudo do ambiente clínico:** de um Red, com 10 cm, pendurado em um clipe de papel esticado, em cima de um rolo de esparadrapo de 1,25 cm
- **Cartelas do ambiente clínico:** de analgésico (4 x 10,5 cm), de antitérmico (9 x 3,9) e de opioide (5 x 4,4), com alguns comprimidos já usados, em pé no chão e apoiadas na parede do fundo
- **Mesa e cadeira do ambiente clínico:** iguais às do depósito, com os blocos brancos e poucos vermelhos
- **No chão do ambiente clínico:** duas cápsulas, embaixo da maca
- **Parede do ambiente clínico:** tiras de papel de eletrocardiograma, de 8 cm de altura; e um relógio inteligente de 3,8 x 4,5 cm, que serve de monitor. O piso imita a manta vinílica dos hospitais
- **Telão do laboratório:** um celular deitado, de 15 x 7,2 cm, apoiado em dois percevejos e ligado por um cabo USB ao computador quântico
- **Mesa de comando do laboratório:** calculadora horizontal, de 14,4 x 5,4 cm, da largura da tela do telão, em cima de dois minitripés de câmera vermelhos, de uns 5,5 cm
- **Computador quântico do laboratório:** uma tampa dourada de pote e quatro moedas (1 real, 25, 50 e 10 centavos), ligadas por fios de cobre, com um dedal na ponta
- **Protótipo do raio crescedor do laboratório:** uma objetiva de câmera de 7,5 cm, pendurada no teto por dois clipes de papel, e quatro filtros de lente de 4,6 cm na parede do fundo
- **Parede e piso do laboratório:** células de painel solar, de 15,6 x 7,8 cm, e uma base de corte, com um quadrado a cada centímetro
- **Radar da sala de localização:** um tablet de 8 polegadas (19,8 x 12,2 cm); a mesa de comando é um controle remoto de 17 x 4,8 cm, em cima de duas pedras de dominó de 4 x 2 cm
- **Dados da sala de localização:** oito, de 2 cm, vermelhos e amarelos, embaixo do controle remoto
- **Antena da sala de localização:** uma forminha de torta de 9 cm, pintada de vermelho, e três palitos de dente, em cima de uma torre de xadrez de 5,2 cm
- **Outros objetos da sala de localização:** bússola de 4,6 cm, dois rastreadores de chaveiro de 3,2 cm e um globo de apontador de 5,2 cm
- **Mapa da sala de localização:** um smartphone de 7,2 x 15 cm, em pé, preso na parede, com um mapa de ruas na tela
- **Mapa de papel da sala de localização:** um mapa-múndi antigo de 20,8 x 17,5 cm, dobrado em sanfona e apoiado na parede
- **Paredes, piso e teto da sala de localização:** mouse pads gigantes, estampados com anéis de radar
- **Impressora 3D da fábrica de armas:** de 39 x 11 x 19 cm, feita de barras roscadas, perfis de alumínio, um espelho e o bico e os bastões de uma pistola de cola quente; o painel dela é um multímetro de bolso de 6,6 x 12 cm
- **Armas da fábrica:** na medida das mãos de um Red: arco de mexedor de café, de 7,3 cm, com flechas de palito de dente; rifle de pregador de roupa; miniaturas de espingarda (6,9 cm) e de pistola (2,1 cm); e duas futuristas, uma pistola de laser com um LED e um rifle de plasma com bobinas de cobre e uma pilha de relógio
- **Bancada da fábrica:** uma régua de madeira de 14 cm em cima de duas baterias de 9 V, com um torno de hobby que segura o arco
- **Robô e drone da fábrica:** um boneco articulado de 10 cm, que se esquiva dos socos, e um mini drone de 5,5 cm, pilotado com um controle; no chão, peças soltas dos dois
- **Esteira da fábrica:** uma correia dentada de 2,5 cm de largura em volta de cinco rolamentos de 2,2 cm
- **Paredes da fábrica:** um paquímetro de 23 cm, quatro chaves Allen de 4 a 7 cm e um projeto em papel quadriculado, de 11 x 7,8 cm
- **Piso, paredes e teto da fábrica:** chapa xadrez de alumínio, com um grupo de gomos a cada 3,5 cm
- **Mesa de corte do ateliê:** uma lata de biscoito amanteigado de 15,4 x 5 cm, com uma tesoura de bordado de 9 cm presa em um carretel e uma almofada de alfinetes em forma de tomate
- **Máquina de costura do ateliê:** uma mini máquina de viagem, de 21 x 9,8 x 17,4 cm, com a agulha e o volante que se mexem
- **Mesa de desenho do ateliê:** um bloco de desenho de 14 x 9 cm, inclinado, com quatro lápis de cor como pés e um palito de picolé como beirada
- **Chão do ateliê:** retalhos e linhas espalhados, fora do caminho dos Reds
- **Bigorna do ateliê:** um dedal de costura em cima de um carretel de madeira enrolado em fita métrica; o martelo é um alfinete de cabeça redonda
- **Traje tecnológico do ateliê:** tem luzes que acendem dos pés à cabeça, comandadas por uma placa de circuito de costurar de 5 cm
- **Trajes do ateliê:** em suportes de madeira torneada: astronauta, ninja, cozinheiro, o Uniforme dos Reds e uma armadura de couro e escamas de metal
- **Paredes do ateliê:** brim de calça jeans, com costura dupla e rebites; no rodapé do fundo, uma fita métrica. O piso e o teto são de feltro
- **Barra da academia:** um prego de 13 cm, com três tampinhas de garrafa de cada lado, que corre diante de dois lápis em pé e pende de dois elásticos
- **Puxador da academia:** uma torre de hashis de 18 cm, com bobinas de costura como roldanas, um barbante, um palito de fósforo como pegador e seis borrachas de duas cores, de 4,2 cm, como pesos
- **Em volta dos aparelhos:** um CD como espelho, uma rolha de vinho como saco de pancada, cadeados como kettlebells, parafusos com porcas como halteres, bolinhas de gude e um tubo de filme fotográfico como pote de suplemento
- **Alvo do estande de tiro:** um cartão de visita de 5 x 9 cm, pendurado no teto por um fio e um prendedor de papel; balança a cada tiro, fica com os furos e dá meia-volta a cada rodada
- **Atrás de cada alvo:** uma esponja de cozinha de 11 x 7,5 x 2,5 cm, em pé, com a fibra verde para a frente
- **Abafadores de ouvido dos Reds:** duas pontas de borracha de fone, presas a um clipe de papel desdobrado; só aparecem enquanto eles atiram
- **Balcões do estande de tiro:** caixas de fósforo de 7,5 x 3,5 x 1,5 cm, as mesmas da cozinha e do depósito, em pé sobre a lixa
- **Estande de tiro, parede:** uma bolacha de chope como alvo de dardos, com alfinetes de mapa, e, entre as raias, um abafador e óculos de reserva, iguais aos de quem atira; no chão, três dedais empilhados, como as latas de um parque
- **Estande de tiro, piso e paredes:** o piso é uma folha de cortiça, de quadro de avisos; as paredes e o teto são bandejas de ovos, que muita gente usa para abafar o som
- **Esteira da sala de cardio:** uma tira de câmara de ar de bicicleta em volta de dois protetores labiais de 7 cm, entre dois palitos de picolé; o painel é um pedômetro apoiado em lápis
- **Bicicleta ergométrica:** lápis de cor, um hand spinner de 4,6 cm como roda, um botão de camisa como coroa, clipes de papel como pedivela e guidão, um elástico como correia e uma palheta de violão como selim
- **Sala de cardio, em volta:** um barbante com tampas de caneta como corda de pular, uma moeda como medalha, um paninho de limpar óculos como toalha, uma bolinha de pingue-pongue como bola de pilates e uma atadura enrolada como colchonete
- **Sala de cardio, piso e paredes:** o piso e o teto são um tapete de ioga; as paredes, colmos de bambu de verdade, de uns 5 cm de grossura, meio Red
- **Corda da sala de circuito:** um cadarço de bota de 4,5 mm, preso ao chão por um pitão, com as ponteiras como pegadores
- **Pneu da sala de circuito:** o de um carrinho de controle remoto, de 6,2 cm, com 2,4 cm de largura; há outro de reserva, apoiado na parede
- **Sala de circuito, em volta:** um cubo mágico de chaveiro como caixa de saltos, dois cadarços iguais ao do exercício, pendurados em alfinetes de cabeça branca, como cordas de escalar, um papel adesivo com o treino do dia e um cronômetro de cozinha
- **Sala de circuito, piso e paredes:** o piso é um tapete de borracha de carro; as paredes e o teto, um papel de tijolos à vista, de 19 x 9 cm
- **Academia, piso e paredes:** o piso e o teto são um quebra-cabeça montado, com peças de 3 cm, como os tatames de encaixe; as paredes são folhas de lixa d'água, com uma faixa de fita isolante
- **Cano de água contra incêndio:** tubos de caneta sextavada de 8 mm, emendados com tampas azuis; o sprinkler é a tampa borrifadora de um perfume, com anel de 15 mm
- **Tampa da entrada:** tampa de rosca de um pote de biscoito, de uns 16 cm, o dobro da largura das outras portas
- **Sala:** 22 cm de altura e 42 cm de largura por módulo

## Criar uma roupa

Toda roupa é usada por cima do Uniforme: o que ficar transparente na imagem dela mostra o vermelho, sem nenhum trabalho a mais.

1. Em `src/sim/residents/wardrobe.ts`, dê um nome à peça, diga onde ela vai (em cima, embaixo ou nos pés) e escolha 3 cores.
2. Em `src/game/residents/garments.ts`, defina o corte: folga, manga, barra, gola e estampa.
3. Em `src/labels.ts`, escreva o nome que aparece no painel.
4. Rode `npm run bake:skins -- nome-da-peca` (calçado: `bake:models`).

Peça de um Red só leva `exclusive: true` no passo 1: serve em quem a veste, mas não aparece no painel nem nos outros. É o caso da jaqueta da Aninha (`src/setup/aninha.ts`), que também tem cabelo e sorriso só dela.
5. Só para calçado: ponha a gravação de uma pisada em `tools/bake/recordings/nome-da-peca.wav` e rode `npm run bake:sounds -- nome-da-peca`.

A manga, a barra e a perna só terminam nas alturas listadas em `HEMS` (`src/game/residents/skinLayout.ts`), onde o modelo consegue formar a dobra. Para uma altura nova, acrescente o valor lá e rode também `npm run bake:models`.

Uma estampa ou um detalhe novo é pintado em `tools/bake/paint-skins.js`. Uma peça que não acompanha o corpo, como um vestido ou um chapéu, precisaria de um modelo próprio, como os calçados.

## Comandos

- `npm run dev`: abre o jogo em modo de desenvolvimento
- `npm test`: roda os testes
- `npm run build`: confere os tipos e gera a versão final em `dist/`
- `npm run preview`: serve a versão final para teste

Os comandos abaixo refazem a arte. Só são necessários se você mudar os modelos. Com exceção dos dois primeiros, precisam do Chrome; os dois últimos, também de uma placa de vídeo:

- `npm run bake:models`: corpos, cabeças, cabelos e calçados em 3D (aceita nomes, como `-- sneakers`)
- `npm run bake:sounds`: som dos passos, a partir das gravações em `tools/bake/recordings` (aceita nomes, como `-- sneakers`)
- `npm run bake:skins`: imagens das roupas (aceita nomes, como `-- pants shorts`)
- `npm run bake`: fotos de reserva, para navegadores sem WebGL nenhum
- `npm run bake:rooms`: salas 3D e as fotos do cenário, usadas sem placa de vídeo

## Opções na URL

- `?renderer=canvas`: força o modo sem placa de vídeo
- `?reds=50`: muda a população inicial (padrão de 100, máximo de 400)

## Publicar em uma hospedagem (Hostinger e parecidas)

O jogo é um site estático: só arquivos, sem banco de dados nem programa rodando no servidor.

1. Rode `npm test` e `npm run build`.
2. Envie **o conteúdo** da pasta `dist/` (e não a pasta) para `public_html`.
3. Confira se o arquivo oculto `.htaccess` foi junto. É ele que liga a segurança, a compressão e o cache.
4. Ative o certificado SSL no painel da hospedagem **antes** de publicar: o `.htaccess` leva todo mundo para `https://`.
5. Abra o site com as ferramentas do navegador (F12) e veja se o Console não mostra erros.

O jogo precisa ficar na raiz de um domínio ou subdomínio. Para uma subpasta, como `site.com/jogo/`, use `npm run build -- --base=/jogo/`.

## Segurança

- **Nada de fora:** todo script, imagem e modelo vem do próprio site. A política de conteúdo (CSP), no `public/.htaccess`, faz o navegador recusar o resto.
- **O que vem de fora do código é conferido:** as opções do endereço (`src/setup/urlOptions.ts`) e os dados de um Red novo (`src/sim/residents/newResident.ts`) só passam se forem válidos.
- **Sem segredos:** tudo o que vai para o navegador é público. O projeto não usa senha nem chave de API, e não coleta nenhum dado de quem joga.
- **Dependências:** `npm audit` avisa se alguma tiver falha conhecida.

## Organização

O [guia da arquitetura](docs/ARQUITETURA.md) explica cada pasta, o caminho de um quadro na tela e o vocabulário do código, para quem nunca viu um jogo por dentro.

- `src/sim`: as regras do jogo
- `src/game`: o desenho e os cliques
- `src/ui`: o painel lateral, com React
- `src/setup`: o que já está pronto quando o jogo abre
- `src/session.ts`: liga as partes
- `tools/bake`: ferramentas que geram a arte de `public/`

No código, um Red se chama `Resident`.
