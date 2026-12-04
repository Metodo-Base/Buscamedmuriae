# Prospecção Saúde

Sistema de prospecção de médicos, clínicas e dentistas de Muriaé: painel, lista de leads,
funil de vendas, ficha com histórico de contatos e a presença digital de cada lead
(site, Google Meu Negócio, Doctoralia, outras plataformas e Google Ads).

## Rodar no computador

```powershell
npm install
npm run dev
```

Abre em http://localhost:5173. Sem configuração, os dados ficam guardados no navegador
(localStorage) e começam com os 690 cadastros do Guia Médico.

## Ligar ao Supabase

1. Crie um projeto em https://supabase.com.
2. Em **SQL Editor**, rode `supabase/migrations/0001_prospeccao.sql`. Ele cria as tabelas
   `leads`, `varreduras` e `interacoes`, a visão `varredura_atual` e as regras de acesso
   (só usuários logados leem e escrevem).
3. Em **Authentication > Users**, crie o usuário de cada pessoa da equipe (e-mail e senha).
4. Importe os cadastros do guia (e a varredura, se já tiver rodado):

   ```powershell
   $env:SUPABASE_URL = "https://SEU-PROJETO.supabase.co"
   $env:SUPABASE_SERVICE_ROLE_KEY = "chave service_role"
   node scripts/importar-supabase.mjs
   ```

5. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
   Rode `npm run dev` de novo: o app pede login e passa a usar o banco.

A chave `service_role` só serve para o script de importação, na sua máquina. Nunca coloque
essa chave no `.env` do app.

## Colocar na internet

O app é um site estático (`npm run build` gera a pasta `dist`). Na Vercel ou na Netlify:
importe o repositório, use `npm run build` como comando e `dist` como pasta de saída e
cadastre as duas variáveis `VITE_SUPABASE_*` nas configurações do projeto.

## Varredura no Google

No site: botão **Varredura no Google** no topo (vários leads) ou **Buscar no Google** na ficha
do lead. Quem consulta o Google é a função `api/varredura.js`, no servidor da Vercel; ela só
atende quem está logado. Cadastre na Vercel a variável `GOOGLE_PLACES_API_KEY` (tipo
**Secreto**, sem `VITE_`). No computador (`npm run dev`), a função usa a mesma variável do
`.env` ou o arquivo `varredura/chave_google.txt`.

Também dá para rodar pelo script: ele fica em `varredura/varredura_google.py` (veja `varredura/LEIA-ME.txt`) e gera
`public/dados/varredura.json`, que você envia pelo botão **Importar arquivo** no topo do app.

## Dados

Os arquivos `public/dados/profissionais.json` e `public/dados/varredura.json` têm nomes e
telefones dos profissionais e **não vão para o repositório** (estão no `.gitignore`). Para
gerá-los numa máquina nova, rode `varredura/preparar.py` com a planilha do guia. Sem eles,
o app abre vazio e você cadastra leads pelo botão **+ Novo lead**.

## Estrutura

- `src/lib/regras.js`: etapas, canais, áreas, telefone e pontuação de oportunidade
- `src/lib/store.js`: dados no navegador ou no Supabase, com as mesmas funções
- `src/components/`: Painel, Leads, Funil, Ficha do lead e Login
- `supabase/migrations/`: esquema do banco
- `scripts/importar-supabase.mjs`: carga inicial no Supabase
