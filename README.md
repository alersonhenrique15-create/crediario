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
| `ferramentas-precos.py` | Troca os preços pela tabela publicada no Avalia |
| `ferramentas-fotos-xiaomi.py` | Busca o render oficial de cada Xiaomi no mi.com |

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
{"modelo":"iPhone 18 Pro","cond":"Lacrado","preco":8600,"precoMax":14500,
 "categoria":"iPhone","marca":"Apple","assinatura":"Bordo",
 "arms":["256GB","512GB","1TB"],
 "variantes":[{"arm":"256GB","cor":"Bordo","preco":8600},
              {"arm":"256GB","cor":"Preto","preco":8800}],
 "cores":[{"nome":"Bordo","hex":"#6E2639"},{"nome":"Preto","hex":"#1C1C1E"}],
 "fotos":{"Bordo":"img/iphone-18-pro-burgundy.webp",
          "principal":"img/iphone-18-pro-burgundy.webp"}}
```

- `fam` é a bolinha em que o aparelho aparece: marca para os Android
  (Xiaomi, Motorola, Samsung, Realme) e categoria para o resto (iPhone,
  iPad, Tablets, Watch, Mac, JBL). A foto da bolinha é a do aparelho mais
  relevante daquela família; a ordem está em `ORDEM_FAM`, no montador.
- `cond` é `Lacrado`, `Seminovo` ou `CPO`. A vitrine mostra "Novo" para
  `Lacrado` e separa a grade em blocos por condição.
- `variantes` é o cruzamento de capacidade e cor, cada combinação com o seu
  preço. Na ficha o cliente troca cor e capacidade e o preço acompanha.
- `assinatura` é a cor de lançamento do modelo: é ela que o card mostra na
  foto e a que vem escolhida quando a ficha abre. A lista fica em
  `ferramentas-catalogo.py`, em `ASSINATURA`.
- `img/_lineups.json` liga modelo a foto de capa, para os aparelhos que não
  têm foto por cor (Android, iPad, Watch e iPhone fora de linha).
- `fotos` tem uma lista de ângulos por cor: `img/<modelo>-<cor>.webp` é a
  capa, `-2` e `-3` são os outros ângulos. Na ficha eles viram miniaturas.
- Sem foto, o card desenha a silhueta do aparelho na cor informada.
- Para colocar uma foto: ponha o arquivo em `img/` e aponte em `fotos`.

## De onde vêm os preços

Saem da planilha do app **Avalia** (`TABELA PREÇOS`), do campo de preço de
venda — não do custo. São 261 linhas da planilha, agrupadas em 129 cards (um por modelo e
condição); 18 ficaram de fora por estarem sem preço de venda.
