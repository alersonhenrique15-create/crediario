# Tecno Cell

Duas páginas, sem servidor e sem banco: dá para abrir direto no celular ou
publicar no GitHub Pages.

| Arquivo | O que é |
| --- | --- |
| `index.html` | Ficha de crediário do cliente + painel de análise do dono |
| `vitrine.html` | Vitrine de aparelhos, com preço, parcela e WhatsApp |
| `produtos.json` | O catálogo da vitrine em formato de dados |
| `img/` | Fotos oficiais dos aparelhos (`lin-*` são as fotos de família) |
| `ferramentas-catalogo.py` | Converte a planilha do Avalia em `produtos.json` |

A vitrine leva para a ficha já preenchida: o botão **Comprar no crediário**
abre `index.html?prod=iPhone%2018%20Pro%20256GB&valor=8600`.

## Mexer na vitrine

Tudo o que muda no dia a dia está no começo do `<script>` do `vitrine.html`:

```js
var LOJA = {
  whats: "5537991486624",   // WhatsApp que recebe
  parcelas: 12,             // em quantas vezes anuncia
  juros: 0,                 // % ao mês. 0 = divide o valor
  ficha: "index.html",
  instagram: ""             // ex.: "tecnocell" — vazio esconde a linha
};
```

**Preços e aparelhos** ficam no bloco `<script type="application/json" id="dados">`,
no fim do arquivo. Cada aparelho é um registro assim:

```json
{"modelo":"iPhone 18 Pro","cond":"Lacrado","preco":8600,"precoMax":11700,
 "categoria":"iPhone","marca":"Apple",
 "opcoes":[{"arm":"256GB","preco":8600},{"arm":"512GB","preco":9500},
           {"arm":"1TB","preco":11700}],
 "cores":[{"nome":"Preto","hex":"#1C1C1E"}],
 "fotos":{"Preto":"img/iphone-18-pro-black.webp","principal":"img/iphone-18-pro-black.webp"}}
```

- `cond` é `Lacrado`, `Seminovo` ou `CPO`. A vitrine mostra "Novo" para
  `Lacrado` e separa a grade em blocos por condição.
- `opcoes` são os armazenamentos do mesmo modelo, cada um com o seu preço;
  o card mostra "a partir de" e o cliente escolhe a capacidade na ficha.
- Sem foto, o card desenha a silhueta do aparelho na cor informada.
- Para colocar uma foto: ponha o arquivo em `img/` e aponte em `fotos`.

## De onde vêm os preços

Saem da planilha do app **Avalia** (`TABELA PREÇOS`), do campo de preço de
venda — não do custo. São 261 linhas da planilha, agrupadas em 129 cards (um por modelo e
condição); 18 ficaram de fora por estarem sem preço de venda.
