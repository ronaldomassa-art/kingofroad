# Sem Placa

Jogo de racha visto de cima. Você começa com um usado, vence rua por rua e tenta derrubar o King of the Street.

- 18 fases, cada uma com um chefe e um desafio diferente
- 36 ruas em cinco cenários, muitas com cruzamento no mesmo nível, mais as retas de arrancada e a pista final
- 10 carros de 5 montadoras, peças com compatibilidade, compra e venda de usados
- Chuva, neve e neblina, com troca de pneu antes da largada
- 3 vagas de save, com o andamento de cada uma
- Celular (toque) e PC (teclado ou controle)

## Publicar

1. Crie um repositório no GitHub e envie todos os arquivos juntos, soltos na raiz (não há pastas).
2. Na Vercel: **Add New > Project**, escolha o repositório e clique em **Deploy**. Não precisa configurar nada: é um site estático, sem etapa de build.

Também funciona no GitHub Pages, na Netlify ou em qualquer hospedagem de arquivos.

## Rodar no computador

Na pasta do jogo:

```
npx serve
```

ou `python3 -m http.server`, e abra o endereço que aparecer. Abrir o `index.html` com dois cliques também funciona na maioria dos navegadores.

## Controles

| Ação | PC | Controle | Celular |
| --- | --- | --- | --- |
| Virar | Setas ou A e D | Alavanca ou direcional | Direcional à esquerda |
| Freio e drift | Espaço, S ou seta para baixo | B ou LT | Freio |
| Nitro | Shift | A ou RT | Nitro |
| Tiro, óleo e mina | E ou X | X ou RB | Tiro |
| Pausa | Esc ou P | Start | Botão de pausa |
| Câmera, som, tela cheia | C, M, F | | |

O carro acelera sozinho. Na arrancada, Espaço (ou A no controle) larga e troca a marcha.

## Onde fica o progresso

O progresso fica guardado no navegador de cada jogador (localStorage). Não há servidor nem cadastro. Trocar de aparelho ou limpar os dados do site começa do zero.

## Mexer no jogo

Todo o código está no `jogo.js`, dividido em partes marcadas com `===== nome =====`: `data.js` (dificuldades), `story.js` (fases e falas), `rivals.js` (adversários), `parts.js` (carros e preços), `career.js` (economia), `tracks.js` (ruas).

Depois de mudar algum arquivo, suba o número em `VERSAO` no `sw.js`.

Para a imagem aparecer ao compartilhar o link, troque `/og.jpg` no `index.html` pelo endereço completo do seu site (por exemplo `https://seusite.vercel.app/og.jpg`).

## Licenças de terceiros

Textos completos em `LICENCAS.txt`.

- [three.js](https://threejs.org) r160, licença MIT
- Fontes Big Shoulders Display e Barlow Condensed, licença OFL

Carros, marcas e personagens são fictícios. Racha em via pública é crime e mata: corra só aqui.
