// Camada de dados. Sem configuração, guarda tudo neste navegador (localStorage).
// Com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env, usa o Supabase.
import { createClient } from '@supabase/supabase-js';
import { leadDoGuia, limparLead, varreduraDaLinha } from './regras.js';

const agora = () => new Date().toISOString();
const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

async function lerJSON(caminho) {
  const r = await fetch(import.meta.env.BASE_URL + caminho);
  if (!r.ok) throw new Error(`Não consegui ler ${caminho} (${r.status})`);
  const j = await r.json();
  return Array.isArray(j) ? j : j.rows || [];
}

// ---------------------------------------------------------------- local
const K = { leads: 'prosp.leads', varr: 'prosp.varreduras', inter: 'prosp.interacoes' };
const ler = (k) => JSON.parse(localStorage.getItem(k) || '[]');
const gravar = (k, v) => localStorage.setItem(k, JSON.stringify(v));

let semeando = null; // evita importar os dados iniciais duas vezes ao mesmo tempo

const localStore = {
  modo: 'local',
  async carregar() {
    if (localStorage.getItem(K.leads) === null) {
      semeando = semeando || (async () => {
        let guia = [];
        try { guia = await lerJSON('dados/profissionais.json'); } catch { /* sem dados do guia: começa vazio */ }
        let varredura = [];
        try { varredura = await lerJSON('dados/varredura.json'); } catch { /* sem varredura ainda */ }
        await this.importarGuia(guia);
        await this.importarVarredura(varredura);
      })();
      await semeando;
    }
    return { leads: ler(K.leads), varreduras: ler(K.varr) };
  },
  async salvarLead(lead) {
    const leads = ler(K.leads);
    const salvo = { ...limparLead(lead), updated_at: agora() };
    if (!salvo.id) { salvo.id = novoId(); salvo.created_at = agora(); }
    const i = leads.findIndex((l) => l.id === salvo.id);
    if (i >= 0) leads[i] = salvo; else leads.unshift(salvo);
    gravar(K.leads, leads);
    return salvo;
  },
  async excluirLead(id) {
    gravar(K.leads, ler(K.leads).filter((l) => l.id !== id));
    gravar(K.inter, ler(K.inter).filter((x) => x.lead_id !== id));
    gravar(K.varr, ler(K.varr).filter((v) => v.lead_id !== id));
  },
  async listarInteracoes(leadId) {
    return ler(K.inter).filter((x) => x.lead_id === leadId).sort((a, b) => b.data.localeCompare(a.data));
  },
  async adicionarInteracao(i) {
    const nova = { ...i, id: novoId(), data: i.data || agora() };
    gravar(K.inter, [nova, ...ler(K.inter)]);
    return nova;
  },
  async excluirInteracao(id) {
    gravar(K.inter, ler(K.inter).filter((x) => x.id !== id));
  },
  async importarGuia(linhas) {
    const leads = ler(K.leads);
    const existentes = new Set(leads.map((l) => l.codigo).filter(Boolean));
    const novos = linhas.filter((r) => !existentes.has(r.id))
      .map((r) => ({ ...leadDoGuia(r), id: novoId(), created_at: agora(), updated_at: agora() }));
    gravar(K.leads, [...leads, ...novos]);
    return novos.length;
  },
  async importarVarredura(linhas) {
    const porCodigo = new Map(ler(K.leads).map((l) => [l.codigo, l.id]));
    const novas = linhas.filter((r) => porCodigo.has(r.id)).map((r) => ({ ...varreduraDaLinha(r, porCodigo.get(r.id)), id: novoId() }));
    const atualizados = new Set(novas.map((v) => v.lead_id));
    gravar(K.varr, [...ler(K.varr).filter((v) => !atualizados.has(v.lead_id)), ...novas]);
    return novas.length;
  },
  // Linhas já com lead_id (vindas da varredura feita pelo próprio app)
  async salvarVarreduras(linhas) {
    const novas = linhas.map((v) => ({ ...v, id: novoId() }));
    const atualizados = new Set(novas.map((v) => v.lead_id));
    gravar(K.varr, [...ler(K.varr).filter((v) => !atualizados.has(v.lead_id)), ...novas]);
    return novas;
  },
  async tokenAcesso() { return null; },
  async apagarTudo() {
    Object.values(K).forEach((k) => localStorage.removeItem(k));
  },
};

// ---------------------------------------------------------------- supabase
function criarSupabaseStore(url, chave) {
  const sb = createClient(url, chave);
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  async function todos(tabela) {
    let saida = [];
    for (let de = 0; ; de += 1000) {
      const parte = ok(await sb.from(tabela).select('*').range(de, de + 999));
      saida = saida.concat(parte);
      if (parte.length < 1000) return saida;
    }
  }
  async function emLotes(itens, fn) {
    for (let i = 0; i < itens.length; i += 500) await fn(itens.slice(i, i + 500));
  }
  return {
    modo: 'supabase',
    auth: sb.auth,
    async carregar() {
      const [leads, varreduras] = await Promise.all([todos('leads'), todos('varredura_atual')]);
      return { leads, varreduras };
    },
    async salvarLead(lead) {
      const { id, created_at, updated_at, ...campos } = limparLead(lead); // eslint-disable-line no-unused-vars
      const q = id ? sb.from('leads').update(campos).eq('id', id) : sb.from('leads').insert(campos);
      return ok(await q.select().single());
    },
    async excluirLead(id) { ok(await sb.from('leads').delete().eq('id', id)); },
    async listarInteracoes(leadId) {
      return ok(await sb.from('interacoes').select('*').eq('lead_id', leadId).order('data', { ascending: false }));
    },
    async adicionarInteracao(i) { return ok(await sb.from('interacoes').insert(i).select().single()); },
    async excluirInteracao(id) { ok(await sb.from('interacoes').delete().eq('id', id)); },
    async importarGuia(linhas) {
      const leads = linhas.map((r) => limparLead(leadDoGuia(r)));
      await emLotes(leads, async (lote) => ok(await sb.from('leads').upsert(lote, { onConflict: 'codigo', ignoreDuplicates: true })));
      return leads.length;
    },
    async importarVarredura(linhas) {
      const ids = await todos('leads');
      const porCodigo = new Map(ids.map((l) => [l.codigo, l.id]));
      const novas = linhas.filter((r) => porCodigo.has(r.id)).map((r) => varreduraDaLinha(r, porCodigo.get(r.id)));
      await emLotes(novas, async (lote) => ok(await sb.from('varreduras').insert(lote)));
      return novas.length;
    },
    async salvarVarreduras(linhas) {
      if (!linhas.length) return [];
      return ok(await sb.from('varreduras').insert(linhas).select());
    },
    async tokenAcesso() {
      const { data } = await sb.auth.getSession();
      return data.session?.access_token || null;
    },
  };
}

const URL_SB = import.meta.env.VITE_SUPABASE_URL;
const CHAVE_SB = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const store = URL_SB && CHAVE_SB ? criarSupabaseStore(URL_SB, CHAVE_SB) : localStore;
