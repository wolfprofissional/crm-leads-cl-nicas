> ⚠️ **Este repositório não é mais usado.** O Isso! CRM agora fica em https://issoagenciadesejo.com.br/isso-crm/ (código no repositório `site-isso-agencia`, pasta `isso-crm/`).
> As páginas daqui só redirecionam para o endereço novo, mantendo links de cadastro e de convite.

# Isso! CRM — o CRM para dentistas, médicos, clínicas de estética e veterinárias

**No ar (testes):** https://wolfprofissional.github.io/crm-leads-cl-nicas/ · cadastro: https://wolfprofissional.github.io/crm-leads-cl-nicas/cadastro.html

Banco: projeto Supabase **Isso! CRM** (`okyiixvdizsfufcrzwkn`). Tabelas: `clinicas`, `membros`, `pacientes`, `lead_historico`.

Sistema simples para clínicas de estética e odontologia controlarem seus leads:
funil em colunas, ficha do lead com WhatsApp, lembretes de retorno e painel de resultados.
Cada clínica entra com seu próprio login e vê **somente os próprios leads**.

> Identidade visual da Isso!: grafite, vermelho desejo, pedra e marfim, com Fraunces e DM Sans.
> Cores em `css/styles.css` (`:root`), textos e listas em `js/config.js`.

## O que já funciona

- **Funil** — Novo contato → Em conversa → Avaliação marcada → Compareceu → Fechou / Perdido.
  - Barra **"Chegou mensagem?"** para anotar em segundos quem chamou no WhatsApp do site ou do Instagram.
  - Arraste os cards entre colunas ou use a seta do card para avançar de etapa (no celular, as pílulas levam a cada coluna).
  - Cards mostram retorno atrasado, avaliação marcada, orçamento e contatos parados há dias.
- **Retornos** — a agenda do dia: atrasados, retornar hoje, contatos sem resposta e avaliações de hoje,
  com faixa dos próximos 7 dias. Ações rápidas: WhatsApp com mensagem pronta, confirmar avaliação,
  "Compareceu", "Faltou", "Marcou avaliação" e adiar (amanhã, +3, +7 dias).
- **Resultados** — calendário de cada dia com faturamento, atendimentos e vendas (cor mais forte = dia que
  vendeu mais) e total de cada semana; atalhos Dia / Semana / Mês / Ano, setas para navegar e **filtro de datas
  personalizado** que move todas as métricas juntas. Comparação com o período anterior, gráficos diários,
  detalhamento por dia, semana ou mês, origem das vendas, procedimentos, funil de conversão e motivos de perda.
  Clique em um dia para ver as vendas, avaliações e atendimentos daquele dia.
- **Ficha do contato** com WhatsApp, etapa, valor, motivo de perda, lembrete de retorno e histórico.
- **Várias clínicas** com seletor no topo e **modo demonstração** com 6 meses de dados de exemplo.

- **Cadastro do consultório** (`cadastro.html`) — o dentista cria a própria conta em 2 passos
  (dados do consultório e acesso). O banco cria a clínica automaticamente, em **teste grátis de 14 dias**,
  e o dentista já entra como dono. Quando o teste acaba, o painel mostra um aviso para falar com a agência.

## Perfis (um sistema, quatro linguagens)
No cadastro a pessoa escolhe a área, e o CRM se adapta: termos (paciente/cliente, avaliação/consulta,
tratamento/procedimento), nomes das etapas, tratamentos sugeridos, motivos de perda e mensagens de WhatsApp.
Tudo fica em `PERFIS` no `js/config.js`.

| Perfil | Link de cadastro |
|---|---|
| Dentista | `cadastro.html?tipo=dentista` |
| Médico(a) | `cadastro.html?tipo=medico` |
| Esteticista | `cadastro.html?tipo=estetica` |
| Veterinário(a) | `cadastro.html?tipo=vet` |
| Agência de marketing digital | `cadastro.html?tipo=agencia` |

Bancos criados antes desta versão: rodar `supabase/migracao-perfis.sql` uma vez.

## Estrutura

```
index.html            painel (login + sistema)
cadastro.html         página de cadastro do consultório
js/cadastro.js        funcionamento do cadastro
css/styles.css        visual (cores da marca em :root)
js/config.js          nome, conexão com Supabase, origens, procedimentos, etapas
js/store.js           acesso aos dados (Supabase ou demonstração)
js/app.js             login, estrutura, ficha do contato e ações
js/funil.js           tela do funil
js/retornos.js        tela de retornos
js/resultados.js      tela de resultados (calendário e métricas)
js/util.js, state.js  utilidades e estado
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
4. Em **Authentication → Sign In / Providers**, deixe o **Email** ligado e **Allow new users to sign up**
   ligado (é o que permite o cadastro pelo site). Deixe **Confirm email** ligado para o dentista confirmar o e-mail.
5. Em **Authentication → URL Configuration**, coloque o endereço do site (passo 3) em **Site URL** e também
   em **Redirect URLs** (necessário para a confirmação de e-mail e o "esqueci minha senha").
6. Opcional: em **Authentication → Emails**, traduza os e-mails de confirmação e de nova senha para o português.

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

O jeito mais fácil: envie o link `seu-site/cadastro.html` para o dentista. Ele mesmo cria a conta.

Para cadastrar manualmente (ex.: cliente que já paga, sem teste):

1. **Authentication → Users → Add user → Create new user** com o e-mail e uma senha da cliente
   (marque *Auto Confirm User*).
2. No **SQL Editor**, use `supabase/nova-clinica.sql` trocando o nome da clínica e o e-mail.
3. Envie para a cliente o endereço do painel, o e-mail e a senha. Ela pode trocar a senha pelo
   "Esqueci minha senha".

Para você (agência) enxergar todas as clínicas, rode o último bloco de `nova-clinica.sql` com o seu e-mail.

---

## Teste grátis e acesso
- O número de dias fica em `supabase/schema.sql` (`dias_teste`) e em `js/config.js` (`DIAS_TESTE`). Mantenha iguais.
- Para liberar um consultório depois do pagamento: no Supabase, tabela `clinicas`, mude `status` para `ativa`.
  Para pausar: `suspensa`.
- Preencha `WHATSAPP_AGENCIA` em `js/config.js` para o botão "Falar no WhatsApp" aparecer quando o teste acaba.
- O bloqueio por fim de teste hoje é na tela. Na etapa de cobrança, ele passa a valer também no banco.
- Antes de divulgar o cadastro, escreva os **termos de uso** e a **política de privacidade** (o cadastro pede o aceite).

## Próximas etapas
- **Etapa 3:** leads automáticos do Meta Lead Ads e dos formulários de site (webhook + Make).
- **Etapa 4:** cobrança mensal (Asaas) e cadastro de clínicas pela própria agência, sem SQL.
- **Depois:** lembrete automático por WhatsApp, relatório mensal, agenda de avaliações.

## LGPD
Guarde apenas dados comerciais do lead (contato, interesse, etapa). Não registre diagnóstico,
prontuário ou outras informações de saúde nas observações. No contrato com a clínica, a agência
é **operadora** dos dados e a clínica é **controladora**.

## Equipe (convites)
- Botão **Equipe** no topo: o administrador gera um convite por e-mail e envia o link (copiar, WhatsApp ou e-mail).
- A pessoa abre `cadastro.html?convite=...`, cria a senha com o mesmo e-mail e entra direto na conta da clínica.
- Permissões: **Equipe** (vê e preenche) ou **Administrador** (também convida e remove).
- Banco: `supabase/migracao-equipe.sql` (já executado).

## Resultados
- Filtros por origem e tratamento valem para todas as métricas.
- Funil etapa a etapa, origem e tratamento do início ao fim (quantidade, %, R$, ticket, tempo), tempo de cada etapa, horários de chegada, motivos de perda, pipeline em aberto e retorno do investimento em anúncios (ROAS).
- **Exportar PDF** (impressão em A4 com cabeçalho do relatório) e **Copiar resumo** (texto pronto para WhatsApp).
- Nicho agência: `supabase/migracao-agencia.sql` (já executado).

## Ficha do lead e datas
- Cada nicho tem a sua ficha completa (em `PERFIS[x].campos`, em `js/config.js`), salva na coluna `extras` (jsonb).
- CEP preenche o endereço automaticamente (ViaCEP); site, Instagram, Drive e e-mail viram atalhos clicáveis.
- “Chegou em” e “Data do fechamento” podem ser informadas, para lançar atendimentos antigos no mês certo.
- Banco: `supabase/migracao-ficha.sql` (já executado).
