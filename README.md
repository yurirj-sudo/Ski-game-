# Morro Abaixo

Jogo de esqui e snowboard em 3D, em terceira pessoa, que roda no navegador do computador e do celular.

## Jogar

Abra `index.html` no navegador. Não precisa instalar nada.

1. Escolha a cor da pista no mapa: verde, azul, vermelha ou preta.
2. Escolha criança ou adulto, esqui ou snowboard.
3. Clique no teleférico (ou em **Subir**) e desça.

| | Computador | Celular |
|---|---|---|
| Virar | ← → ou A D | segurar o lado da tela |
| Pular | espaço | botão Pular |
| Frear | ↓ ou S | botão Frear |
| Pausar | Esc ou P | botão Pausar |

Bandeira perdida soma 3 s. Rampa bem saltada desconta 1 s.

## Mexer no jogo

- `js/places.js`: pistas, personagens, equipamentos e tempos de medalha. Para criar uma pista, copie um bloco; o mapa aceita várias por cor.
- `js/course.js`: geração da pista e física, sem nada de tela.
- `js/map.js`: mapa da montanha e subida no teleférico.
- `js/scene.js`: visual 3D (three.js 0.160, em `js/three.min.js`).
- `js/game.js`: telas, câmera, controles e resultado.

Testes: `node --test tests/*.test.js`
