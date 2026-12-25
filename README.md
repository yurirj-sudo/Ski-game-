# Morro Abaixo

Jogo de esqui e snowboard em 3D, em terceira pessoa, que roda no navegador do computador e do celular.

## Jogar

Abra `index.html` no navegador. Não precisa instalar nada.

1. Escolha a cor da pista no mapa: verde, azul, vermelha ou preta.
2. Escolha criança ou adulto, esqui ou snowboard, pista cheia de gente ou privada.
3. Clique no teleférico (ou em **Subir**) e desça.

| | Computador | Celular |
|---|---|---|
| Virar | ← → ou A D | segurar o lado da tela |
| Pular | espaço | botão Pular |
| Manobra (no ar) | X | botão Manobra |
| Frear | ↓ ou S | botão Frear |
| Empurrar (quase parado) | ↑ | botão Empurrar |
| Pausar | Esc ou P | botão Pausar |

Bandeira perdida soma 3 s. Rampa bem saltada desconta 1 s. Bandeiras e manobras rendem dinheiro para a loja, que fica no celular do jogo.

Num tombo leve o jogador se levanta, busca o equipamento, calça e segue. Toda batida forte chama o resgate: ambulância, hospital e casa. O botão Pular leva direto para casa, já recuperado. Árvore, pedra, tronco, torre do teleférico e casa são sólidos: de leve, o jogador escorrega em volta; de frente, cai; e, rolando, bate e para ou desvia.

## Jogo livre

A mansão fica no alto da montanha. Nela o jogador anda (toca onde quer ir, usa o círculo "Andar" ou as setas; E para agir), deita, senta, vê TV, nada, toca piano, joga sinuca e fliperama e sara a perna. São dois andares e 16 ambientes. No armário do quarto pega esquis ou snowboard, sai pela porta e desce a montanha inteira sem escolher pista. O mapa também tem um botão para ir direto para lá.

## Mexer no jogo

- `js/places.js`: pistas, personagens, equipamentos e tempos de medalha. Para criar uma pista, copie um bloco; o mapa aceita várias por cor.
- `js/course.js`: geração da pista e física, sem nada de tela.
- `js/map.js`: mapa da montanha e subida no teleférico.
- `js/scene.js`: visual 3D (three.js 0.160, em `js/three.min.js`).
- `js/rescue.js`: resgate na pista, viagem, hospital e posturas das pessoas.
- `js/ambulance.js`: ambulância com portas que abrem, interior e maca de pernas dobráveis.
- `js/build.js`: kit de construção das casas (paredes, vidros, escadas, texturas); `js/furniture.js`: móveis e o que dá para fazer com eles; `js/houses.js`: a planta de cada casa.
- `js/style.js`: desenhos dos esquis e pranchas, capacetes, coisas nas costas e cor do rastro (os itens estão em `js/shop.js`).
- `js/friends.js`: quem mora na montanha. `js/pool.js`: sinuca (física em `sim`, partida em `play`). `js/pingpong.js`: ping-pong (bola e regras em `sim`, partida em `play`). `js/arcade.js`: os três jogos do fliperama.
- `js/village.js`: vilas em volta da lojinha, do café e da casa dos pais. `js/chat.js`: respostas das mensagens. `js/crew.js`: Léo e Bia esquiando junto.
- `js/spots.js`: lugares que dá para marcar no mapa, com a trilha de cada um. `js/moto.js`: moto de neve (direção em `drive`, passeio em `rideMoto`). `js/save.js`: nome, configurações e jogo salvo.
- `js/walk.js`: andar a pé (toque, controle, câmera, caminho até o ponto) e descansar.
- `js/gait-data.js`: passada de captura de movimento (DeepMimic, licença MIT), gerada por `tools/build_gait.py`.
- `js/shop.js` e `js/phone.js`: dinheiro, loja e celular (câmera, vídeos, ligações).
- `js/rider-data.js`: corpos e rostos, gerado por `tools/build_rider.py` a partir do MakeHuman (CC0).
- `js/game.js`: telas, câmera, controles e resultado.

Testes: `node --test tests/*.test.js`
