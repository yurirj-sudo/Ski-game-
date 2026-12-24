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

Uma batida muito forte chama o resgate: ambulância, hospital, semanas de descanso na mansão e volta à pista. O botão Pular encerra em qualquer parte.

## Mexer no jogo

- `js/places.js`: pistas, personagens, equipamentos e tempos de medalha. Para criar uma pista, copie um bloco; o mapa aceita várias por cor.
- `js/course.js`: geração da pista e física, sem nada de tela.
- `js/map.js`: mapa da montanha e subida no teleférico.
- `js/scene.js`: visual 3D (three.js 0.160, em `js/three.min.js`).
- `js/rescue.js`: resgate, ambulância, hospital e posturas das pessoas.
- `js/mansion.js`: chegada à mansão, sala e passagem para a pista.
- `js/shop.js` e `js/phone.js`: dinheiro, loja e celular (câmera, vídeos, ligações).
- `js/rider-data.js`: corpos e rostos, gerado por `tools/build_rider.py` a partir do MakeHuman (CC0).
- `js/game.js`: telas, câmera, controles e resultado.

Testes: `node --test tests/*.test.js`
