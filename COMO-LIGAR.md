# Ligar o sistema — 3 cliques seus, o resto é comigo

O site já está no ar. Falta só o **banco de dados**, que é onde as fichas ficam
guardadas. Ele precisa estar na sua conta porque são dados dos seus clientes.

É de graça, não pede cartão, e você só faz a parte de baixo.

---

## O que você faz (uns 5 minutos)

### 1. Criar a conta
Abra **supabase.com** → botão **Start your project** → **Continue with Google**
(use o mesmo e-mail da loja).

### 2. Criar o projeto
Clique em **New project** e preencha:

- **Name:** `crediario`
- **Database password:** clique em **Generate a password** e depois em **Copy** (guarde num bloco de notas)
- **Region:** `South America (São Paulo)`

Clique em **Create new project** e espere uns 2 minutos aparecer o painel.

### 3. Montar tudo de uma vez
Menu da esquerda → **SQL Editor** → **New query**.

Abra o arquivo **`banco/banco.sql`** deste projeto, **copie tudo** (Ctrl+A, Ctrl+C),
cole na caixa e clique em **Run**.

No final vão aparecer três linhas assim:

```
Alerson entra com o usuario "alerson" e a senha:  0b78dd5e
Camila  entra com o usuario "camila"  e a senha:  b97fe9e9
Andreia entra com o usuario "andreia" e a senha:  c3d765a5
```

**Anote essas três senhas.** São elas que vocês usam para entrar no painel.
(Depois dá para trocar por uma senha fácil de lembrar — é só me pedir.)

### 4. Me mandar duas coisas
Menu → **Project Settings** (a engrenagem) → **API**. Copie e me mande:

- **Project URL** — parecido com `https://abcdefgh.supabase.co`
- **anon public** — uma chave longa, começa com `eyJ...`

Pode mandar aqui no chat. Essa chave é pública de propósito: com ela só dá para
**enviar** ficha, nunca para ler os dados de ninguém.

---

## O que eu faço depois que você mandar

- Ligo o site no banco e publico
- Importo seus **2.565 clientes** (o arquivo que te mandei)
- Testo uma ficha de verdade, do começo ao fim
- Configuro a notificação no seu celular
- Te mando os links prontos para usar e para botar no Stories

---

## Enquanto isso, o que já funciona

O link já pode ir no Stories hoje. Sem o banco ligado, a ficha que o cliente
preenche abre o **WhatsApp da loja** com tudo preenchido e organizado. Já é melhor
do que as meninas copiarem e colarem.

## Dúvidas rápidas

**Preciso pagar alguma coisa?** Não. O plano grátis do Supabase aguenta uma loja
do seu tamanho com folga.

**Trocar a senha de alguém:** me peça, ou rode no SQL Editor:
`select public.criar_acesso('camila@tecnocell.app','Camila','camila','vendedor','novasenha');`

**Quem aprova:** só o Alerson. As vendedoras preenchem, conferem e anotam; o botão
de aprovar nem aparece para elas.
