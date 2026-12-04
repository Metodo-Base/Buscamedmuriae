-- Prospecção de profissionais de saúde: leads, varreduras no Google e histórico de contatos.
-- Rode no Supabase: SQL Editor > New query > cole este arquivo > Run.

create extension if not exists pgcrypto;

-- Leads: um por profissional ou clínica -------------------------------------
create table if not exists public.leads (
  id               uuid primary key default gen_random_uuid(),
  codigo           text unique,                 -- id do Guia Médico (nulo para lead cadastrado à mão)
  nome             text not null,
  categoria        text not null default 'Médicos',
  especialidade    text not null default '',
  area             text not null default '',
  registro         text not null default '',    -- CRM, CRO, CRP...
  telefone         text not null default '',
  tipo_telefone    text not null default '' check (tipo_telefone in ('', 'Fixo', 'Celular', 'Sem telefone')),
  whatsapp         text not null default '',
  email            text not null default '',
  instagram        text not null default '',
  endereco         text not null default '',
  bairro           text not null default '',
  cidade           text not null default 'Muriaé',
  link_guia        text not null default '',
  origem           text not null default 'manual' check (origem in ('guia', 'manual', 'indicacao', 'outro')),
  etapa            text not null default 'novo'
                   check (etapa in ('novo', 'contatado', 'reuniao', 'proposta', 'fechado', 'perdido')),
  interesse        text[] not null default '{}', -- 'ia', 'site', 'google'
  -- presença digital marcada à mão: 'sim', 'nao' ou '' (a verificar)
  canal_site       text not null default '' check (canal_site in ('', 'sim', 'nao')),
  canal_gmb        text not null default '' check (canal_gmb in ('', 'sim', 'nao')),
  canal_doctoralia text not null default '' check (canal_doctoralia in ('', 'sim', 'nao')),
  canal_outras     text not null default '' check (canal_outras in ('', 'sim', 'nao')),
  canal_ads        text not null default '' check (canal_ads in ('', 'sim', 'nao')),
  proximo_contato  date,
  valor_estimado   numeric(12, 2),
  observacoes      text not null default '',
  responsavel      uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists leads_etapa_idx on public.leads (etapa);
create index if not exists leads_categoria_idx on public.leads (categoria);
create index if not exists leads_proximo_contato_idx on public.leads (proximo_contato);

create or replace function public.tocar_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists leads_updated_at on public.leads;
create trigger leads_updated_at before update on public.leads
  for each row execute function public.tocar_updated_at();

-- Varreduras no Google (uma linha por consulta; guarda o histórico) ----------
create table if not exists public.varreduras (
  id              uuid primary key default gen_random_uuid(),
  lead_id         uuid not null references public.leads (id) on delete cascade,
  gmb             text not null default '',   -- 'sim', 'nao' ou '' (erro)
  site            text not null default '',
  doctoralia      text not null default '',
  outras          text not null default '',
  confianca       text not null default '',   -- alta, media, baixa, nao encontrado, erro
  nome_google     text not null default '',
  endereco_google text not null default '',
  telefone_google text not null default '',
  nota            numeric(2, 1),
  avaliacoes      integer,
  maps_url        text not null default '',
  site_url        text not null default '',
  status_negocio  text not null default '',
  busca           text not null default '',
  consultado_em   timestamptz not null default now()
);

create index if not exists varreduras_lead_idx on public.varreduras (lead_id, consultado_em desc);

-- Só a consulta mais recente de cada lead
create or replace view public.varredura_atual with (security_invoker = true) as
  select distinct on (lead_id) *
  from public.varreduras
  order by lead_id, consultado_em desc;

-- Histórico de contatos ------------------------------------------------------
create table if not exists public.interacoes (
  id         uuid primary key default gen_random_uuid(),
  lead_id    uuid not null references public.leads (id) on delete cascade,
  tipo       text not null default 'nota'
             check (tipo in ('ligacao', 'whatsapp', 'email', 'visita', 'reuniao', 'nota')),
  descricao  text not null default '',
  data       timestamptz not null default now(),
  autor      uuid default auth.uid() references auth.users (id) on delete set null
);

create index if not exists interacoes_lead_idx on public.interacoes (lead_id, data desc);

-- Acesso: qualquer usuário logado da equipe lê e escreve -----------------------
alter table public.leads enable row level security;
alter table public.varreduras enable row level security;
alter table public.interacoes enable row level security;

drop policy if exists "equipe acessa leads" on public.leads;
create policy "equipe acessa leads" on public.leads
  for all to authenticated using (true) with check (true);

drop policy if exists "equipe acessa varreduras" on public.varreduras;
create policy "equipe acessa varreduras" on public.varreduras
  for all to authenticated using (true) with check (true);

drop policy if exists "equipe acessa interacoes" on public.interacoes;
create policy "equipe acessa interacoes" on public.interacoes
  for all to authenticated using (true) with check (true);
