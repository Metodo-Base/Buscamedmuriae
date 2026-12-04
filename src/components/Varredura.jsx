import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIAS } from '../lib/regras.js';
import { varrer } from '../lib/varrer.js';

// Janela da varredura no Google para vários leads de uma vez.
export default function Varredura({ leads, onGravar, onFechar }) {
  const [quais, setQuais] = useState('pendentes');
  const [categoria, setCategoria] = useState('');
  const [estado, setEstado] = useState('pronto'); // pronto | rodando | fim
  const [progresso, setProgresso] = useState(null);
  const [erro, setErro] = useState('');
  const [espera, setEspera] = useState(0);
  const parar = useRef(false);

  const alvo = useMemo(() => leads.filter((l) => (!categoria || l.categoria === categoria)
    && (quais === 'todos' || !l.ef?.google)), [leads, quais, categoria]);
  const pendentes = useMemo(() => leads.filter((l) => !l.ef?.google).length, [leads]);

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && estado !== 'rodando') onFechar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [estado, onFechar]);

  async function comecar() {
    if (!alvo.length) return;
    parar.current = false;
    setErro('');
    setEstado('rodando');
    setProgresso({ feitos: 0, achados: 0, erros: 0, total: alvo.length });
    try {
      await varrer(alvo, { aoGravar: onGravar, aoProgresso: setProgresso, aoEsperar: setEspera, deveParar: () => parar.current });
    } catch (e) {
      setErro(e.message || String(e));
    } finally {
      setEspera(0);
      setEstado('fim');
    }
  }

  const pct = progresso?.total ? Math.round((progresso.feitos / progresso.total) * 100) : 0;

  return (
    <div className="fundo centro" onMouseDown={(e) => { if (e.target === e.currentTarget && estado !== 'rodando') onFechar(); }}>
      <section className="janela" role="dialog" aria-modal="true" aria-labelledby="titulo-varredura">
        <header className="ficha-topo">
          <div>
            <h2 id="titulo-varredura">Varredura no Google</h2>
            <p className="muted pequeno">Procura cada lead no Google Maps e marca Google Meu Negócio, site, Doctoralia, nota e avaliações.</p>
          </div>
          <button type="button" className="btn fantasma" onClick={onFechar} disabled={estado === 'rodando'} aria-label="Fechar">✕</button>
        </header>

        <div className="janela-corpo">
          {estado === 'pronto' && (
            <>
              <fieldset className="opcoes">
                <legend>Quem consultar</legend>
                <label><input type="radio" name="quais" checked={quais === 'pendentes'} onChange={() => setQuais('pendentes')} /> Só quem ainda não foi consultado ({pendentes})</label>
                <label><input type="radio" name="quais" checked={quais === 'todos'} onChange={() => setQuais('todos')} /> Todos, consultando de novo ({leads.length})</label>
              </fieldset>
              <label className="campo-rotulado">
                <span>Categoria</span>
                <select className="campo" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                  <option value="">Todas as categorias</option>
                  {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <p className="pequeno">
                <strong>{alvo.length} consultas.</strong>{' '}
                <span className="muted">Cada lead é uma consulta ao Google. As primeiras 1.000 do mês são grátis; depois o Google cobra.</span>
              </p>
              <div className="ficha-acoes">
                <button type="button" className="btn primario" onClick={comecar} disabled={!alvo.length}>Começar varredura</button>
                <button type="button" className="btn" onClick={onFechar}>Cancelar</button>
              </div>
            </>
          )}

          {estado !== 'pronto' && progresso && (
            <>
              <p>
                {estado === 'rodando' ? 'Consultando…' : 'Varredura encerrada.'}{' '}
                <strong>{progresso.feitos} de {progresso.total}</strong>
              </p>
              <span className="barra-trilho" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <span className="barra" style={{ width: pct + '%', background: 'var(--destaque)' }} />
              </span>
              <p className="pequeno muted">
                {progresso.achados} com perfil no Google
                {progresso.erros ? ` · ${progresso.erros} com erro (tente de novo depois)` : ''}
              </p>
              {estado === 'rodando' && espera > 0 && (
                <p className="pequeno espera" role="status">
                  O Google limita as consultas por minuto. Continuando sozinho em {espera}s…
                </p>
              )}
              {erro && <div className="alerta">{erro}</div>}
              <div className="ficha-acoes">
                {estado === 'rodando' ? (
                  <button type="button" className="btn perigo" onClick={() => { parar.current = true; }}>Parar</button>
                ) : (
                  <button type="button" className="btn primario" onClick={onFechar}>Fechar</button>
                )}
              </div>
              {estado === 'rodando' && <p className="pequeno muted">Pode demorar alguns minutos. Deixe esta janela aberta.</p>}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
