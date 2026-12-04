import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { store } from './lib/store.js';
import { areaDe, enriquecer, tipoTelefone } from './lib/regras.js';
import Painel from './components/Painel.jsx';
import Leads from './components/Leads.jsx';
import Funil from './components/Funil.jsx';
import Ficha from './components/Ficha.jsx';
import Login from './components/Login.jsx';
import Varredura from './components/Varredura.jsx';
import { varrer } from './lib/varrer.js';

const ABAS = [
  { key: 'painel', rotulo: 'Painel' },
  { key: 'leads', rotulo: 'Leads' },
  { key: 'funil', rotulo: 'Funil' },
];

function abaDaUrl() {
  const h = window.location.hash.replace('#', '');
  return ABAS.some((a) => a.key === h) ? h : 'painel';
}

export default function App() {
  const [sessao, setSessao] = useState(store.modo === 'local' ? 'local' : null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [leads, setLeads] = useState([]);
  const [varreduras, setVarreduras] = useState([]);
  const [aba, setAba] = useState(abaDaUrl);
  const [ficha, setFicha] = useState(null); // lead aberto, ou {} para novo
  const [filtroInicial, setFiltroInicial] = useState(null);
  const [janelaVarredura, setJanelaVarredura] = useState(false);
  const arquivo = useRef(null);

  useEffect(() => {
    const f = () => setAba(abaDaUrl());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  useEffect(() => {
    if (store.modo !== 'supabase') return undefined;
    store.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = store.auth.onAuthStateChange((_e, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const recarregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const d = await store.carregar();
      setLeads(d.leads);
      setVarreduras(d.varreduras);
    } catch (e) {
      setErro(e.message || String(e));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { if (sessao) recarregar(); }, [sessao, recarregar]);

  const enriquecidos = useMemo(() => {
    const porLead = new Map(varreduras.map((v) => [v.lead_id, v]));
    return leads.map((l) => enriquecer(l, porLead.get(l.id)));
  }, [leads, varreduras]);

  const mostrarAviso = (txt) => {
    setAviso(txt);
    window.clearTimeout(mostrarAviso.t);
    mostrarAviso.t = window.setTimeout(() => setAviso(''), 2800);
  };

  async function salvar(lead) {
    const pronto = { ...lead };
    pronto.tipo_telefone = pronto.telefone ? tipoTelefone(pronto.telefone) : 'Sem telefone';
    if (!pronto.area) pronto.area = areaDe(pronto.especialidade, pronto.categoria);
    try {
      const salvo = await store.salvarLead(pronto);
      setLeads((ls) => (ls.some((l) => l.id === salvo.id) ? ls.map((l) => (l.id === salvo.id ? salvo : l)) : [salvo, ...ls]));
      return salvo;
    } catch (e) {
      mostrarAviso('Não foi possível salvar: ' + (e.message || e));
      throw e;
    }
  }

  async function excluir(id) {
    try {
      await store.excluirLead(id);
      setLeads((ls) => ls.filter((l) => l.id !== id));
      setFicha(null);
      mostrarAviso('Lead excluído.');
    } catch (e) {
      mostrarAviso('Não foi possível excluir: ' + (e.message || e));
    }
  }

  async function importarVarredura(ev) {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      const n = await store.importarVarredura(Array.isArray(j) ? j : j.rows || []);
      await recarregar();
      mostrarAviso(`Varredura importada: ${n} cadastros atualizados.`);
    } catch (e) {
      mostrarAviso('Arquivo inválido: ' + (e.message || e));
    }
  }

  // Coloca no estado as varreduras recém-gravadas, no lugar das antigas do mesmo lead
  const gravarVarreduras = useCallback((novas) => {
    const ids = new Set(novas.map((v) => v.lead_id));
    setVarreduras((vs) => [...vs.filter((v) => !ids.has(v.lead_id)), ...novas]);
  }, []);

  async function varrerUm(lead) {
    try {
      const r = await varrer([lead], { aoGravar: gravarVarreduras });
      mostrarAviso(r.erros ? 'O Google não respondeu. Tente de novo.' : r.achados ? 'Perfil no Google encontrado.' : 'Nenhum perfil no Google encontrado.');
    } catch (e) {
      mostrarAviso(e.message || String(e));
    }
  }

  function irPara(key, filtro) {
    if (filtro) setFiltroInicial({ ...filtro, _t: Date.now() });
    window.location.hash = key;
  }

  if (!sessao) return <Login auth={store.auth} />;

  const fichaAtual = ficha && ficha.id ? enriquecidos.find((l) => l.id === ficha.id) || ficha : ficha;

  return (
    <div className="app">
      <header className="topo">
        <div className="marca">
          <span className="marca-ponto" />
          <div>
            <strong>Prospecção Saúde</strong>
            <small>Muriaé e região</small>
          </div>
        </div>
        <nav className="abas" aria-label="Seções">
          {ABAS.map((a) => (
            <a key={a.key} href={'#' + a.key} className={aba === a.key ? 'ativa' : ''}>{a.rotulo}</a>
          ))}
        </nav>
        <div className="topo-acoes">
          <button type="button" className="btn" onClick={() => setJanelaVarredura(true)} title="Procurar os leads no Google">
            Varredura no Google
          </button>
          <button type="button" className="btn fantasma" onClick={() => arquivo.current?.click()} title="Importar varredura.json gerado pelo script">
            Importar arquivo
          </button>
          <input ref={arquivo} type="file" accept=".json,application/json" hidden onChange={importarVarredura} />
          <button type="button" className="btn primario" onClick={() => setFicha({})}>+ Novo lead</button>
          {store.modo === 'supabase' && (
            <button type="button" className="btn fantasma" onClick={() => store.auth.signOut()}>Sair</button>
          )}
        </div>
      </header>

      <main className="conteudo">
        {erro && <div className="alerta">Não foi possível carregar os dados: {erro}</div>}
        {carregando && !leads.length ? (
          <div className="carregando">Carregando leads…</div>
        ) : (
          <>
            {aba === 'painel' && <Painel leads={enriquecidos} onAbrir={setFicha} irPara={irPara} />}
            {aba === 'leads' && (
              <Leads leads={enriquecidos} onAbrir={setFicha} onSalvar={salvar} filtroInicial={filtroInicial} />
            )}
            {aba === 'funil' && <Funil leads={enriquecidos} onAbrir={setFicha} onSalvar={salvar} />}
          </>
        )}
      </main>

      <footer className="rodape">
        {store.modo === 'local'
          ? 'Dados guardados neste navegador. Configure o Supabase para usar em equipe e na internet.'
          : 'Conectado ao Supabase.'}
      </footer>

      {ficha && (
        <Ficha
          lead={fichaAtual}
          onFechar={() => setFicha(null)}
          onSalvar={async (l) => { const s = await salvar(l); setFicha(s); mostrarAviso('Lead salvo.'); return s; }}
          onExcluir={excluir}
          onVarrer={varrerUm}
        />
      )}
      {janelaVarredura && (
        <Varredura leads={enriquecidos} onGravar={gravarVarreduras} onFechar={() => setJanelaVarredura(false)} />
      )}
      {aviso && <div className="aviso" role="status">{aviso}</div>}
    </div>
  );
}
