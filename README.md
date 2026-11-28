# Lumi Leads — painel de leads para clínicas

Sistema simples para clínicas de estética e odontologia controlarem seus leads:
funil em colunas, ficha do lead com WhatsApp, lembretes de retorno e painel de resultados.
Cada clínica entra com seu próprio login e vê **somente os próprios leads**.

> "Lumi Leads" é um nome provisório. Para trocar, edite `APP_NAME` em `js/config.js`.

## O que já funciona (etapas 1 e 2)

- **Funil** — Novo lead → Em contato → Avaliação agendada → Compareceu → Fechou / Perdido.
  Arraste os cards entre as colunas (no celular, abra o card e toque na etapa).
- **Ficha do lead** — nome, WhatsApp, procedimento, origem, data da avaliação, valor,
  motivo da perda, próximo retorno, observações e histórico de contatos.
- **Botão de WhatsApp** com mensagem pronta (edite `WHATSAPP_MSG` em `js/config.js`).
- **Retornos** — atrasados, de hoje, leads novos sem contato, próximos 7 dias e avaliações agendadas.
- **Resultados** — leads recebidos, avaliações, vendas, faturamento, conversão, ticket médio,
  origem dos leads, procedimentos mais procurados e motivos de perda.
- **Várias clínicas** — se um usuário (ex.: a agência) tiver acesso a mais de uma clínica,
  aparece um seletor no topo.
- **Modo demonstração** — sem configurar o Supabase, o sistema abre com dados de exemplo
  (salvos só no navegador). Ótimo para mostrar a clínicas antes de vender.

## Estrutura

```
index.html            página principal
css/styles.css        visual (cores da marca em :root)
js/config.js          nome, conexão com Supabase, origens, procedimentos, etapas
js/store.js           acesso aos dados (Supabase ou demonstração)
js/app.js             telas e funcionamento
supabase/schema.sql   banco de dados + segurança por clínica
supabase/nova-clinica.sql  como cadastrar uma clínica e dar acesso
```

Não precisa instalar nada nem "compilar": são arquivos estáticos.

---

## Passo a passo para colocar no ar

### 1. Criar o banco no Supabase
1. Crie uma conta em [supabase.com](https://supabase.com) e um **New project**
   (região: *South America (São Paulo)*).
2. Vá em **SQL Editor → New query**, cole todo o conteúdo de `supabase/schema.sql` e clique **Run**.
3. Vá em **Project Settings → API** e copie a **Project URL** e a **anon public key**.
4. Em **Authentication → Sign In / Providers**, deixe o **Email** ligado. Se quiser que só você crie
   usuários, desligue **Allow new users to sign up**.
5. Em **Authentication → URL Configuration**, coloque o endereço do site (passo 3) em **Site URL**
   (necessário para o "esqueci minha senha").

### 2. Ligar o sistema ao banco
Edite `js/config.js` e preencha:
```js
SUPABASE_URL: 'https://xxxxx.supabase.co',
SUPABASE_ANON_KEY: 'eyJ...',
```
A *anon key* pode ficar no código: ela é pública. Quem protege os dados é a segurança do banco
(cada usuário só lê as clínicas a que está vinculado).

### 3. Publicar na Vercel
1. Crie uma conta em [vercel.com](https://vercel.com) entrando com o GitHub.
2. **Add New → Project →** escolha este repositório → **Deploy** (não precisa mudar nenhuma configuração).
3. Depois, em **Settings → Domains**, dá para usar um endereço seu, ex.: `painel.suaagencia.com.br`.

Cada alteração enviada ao GitHub é publicada automaticamente.

> Observação: o plano gratuito da Vercel é para uso pessoal; para uso comercial com clientes
> pagantes, avalie o plano Pro, ou use alternativas como Netlify ou Cloudflare Pages
> (confira as regras e preços atuais de cada uma).

### 4. Cadastrar uma clínica
1. **Authentication → Users → Add user → Create new user** com o e-mail e uma senha da cliente
   (marque *Auto Confirm User*).
2. No **SQL Editor**, use `supabase/nova-clinica.sql` trocando o nome da clínica e o e-mail.
3. Envie para a cliente o endereço do painel, o e-mail e a senha. Ela pode trocar a senha pelo
   "Esqueci minha senha".

Para você (agência) enxergar todas as clínicas, rode o último bloco de `nova-clinica.sql` com o seu e-mail.

---

## Próximas etapas
- **Etapa 3:** leads automáticos do Meta Lead Ads e dos formulários de site (webhook + Make).
- **Etapa 4:** cobrança mensal (Asaas) e cadastro de clínicas pela própria agência, sem SQL.
- **Depois:** lembrete automático por WhatsApp, relatório mensal, agenda de avaliações.

## LGPD
Guarde apenas dados comerciais do lead (contato, interesse, etapa). Não registre diagnóstico,
prontuário ou outras informações de saúde nas observações. No contrato com a clínica, a agência
é **operadora** dos dados e a clínica é **controladora**.
