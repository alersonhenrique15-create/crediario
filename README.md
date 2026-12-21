# Crediário Tecno Cell

Sistema de crediário próprio da loja: o cliente preenche a ficha por um link aberto
(Stories), a ficha cai na hora no painel da loja, o administrador aprova e o cliente
é avisado no WhatsApp.

**Comece por aqui: [COMO-LIGAR.md](COMO-LIGAR.md)**

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | Ficha do cliente. É o link que vai no Stories. |
| `vendedora.html` | Ficha no balcão: a vendedora preenche com o cliente na frente e a análise sai na hora. |
| `painel.html` | Painel do dono: fila de fichas, veredito da política, aprovação, histórico e ajustes. |
| `manual.html` | Manual do crediário: a política de crédito escrita, para a equipe toda. |
| `config.js` | **O único arquivo que você edita**: WhatsApp da loja e chaves do Supabase. |
| `assets/politica.js` | O motor da análise: nota de 0 a 1000, faixa, limite, entrada mínima e contraproposta. |
| `assets/conferencia.js` | As perguntas de conferência, iguais no balcão e no painel. |
| `banco/banco.sql` | Banco de dados: tabelas, segurança, notificação e envio de WhatsApp. |
| `banco/02-politica.sql` | Atualização que guarda a análise e o histórico do CPF. |
| `banco/03-clientes-loja.sql` | Base de clientes da loja (vinda do Mercado Phone) e a busca por CPF do balcão. |
| `assets/` | Visual, ícones, dados e a biblioteca do Supabase. |
| `manifest.webmanifest`, `sw.js` | Fazem o painel virar aplicativo no celular. |

## Como funciona

1. A ficha entra por dois caminhos: o **link do Stories** (o cliente preenche sozinho) ou a
   **ficha de balcão** (a vendedora preenche com o cliente na frente, já conferindo documento
   e SPC). No balcão, digitar o CPF já preenche o cadastro do cliente e mostra o que ele
   fez de crediário aqui — o link público nunca faz essa busca, para não vazar dados.
2. Tudo entra no banco por uma única porta (`enviar_ficha`), que valida CPF, renda e
   autorização, e trava repetição e abuso. O link público nunca consegue gravar conferência,
   nota ou origem — isso é só da equipe logada.
3. O banco avisa na hora: Telegram e/ou WhatsApp do dono.
4. A **política** (`assets/politica.js`) analisa: 7 portões que reprovam na hora, nota de 0 a
   1000 em 6 blocos, faixa A–E, limite pelo menor entre renda / perfil / teto da 1ª compra,
   entrada mínima e contraproposta pronta.
5. O dono aprova, recusa ou faz contraproposta ajustando valor, entrada e prazo — a mensagem
   do cliente se refaz sozinha e sai automática se houver API de WhatsApp.

Quem aprova é só o administrador. As vendedoras veem, conferem e anotam.
As regras estão escritas no **manual**, dentro do sistema.
