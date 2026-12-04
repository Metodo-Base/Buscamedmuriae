import { useMemo, useState } from 'react';
import { CATEGORIAS, ETAPAS, formatarData, hojeISO, semAcento } from '../lib/regras.js';

const LIMITE = 40;

export default function Funil({ leads, onAbrir, onSalvar }) {
  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState('');
  const [arrastando, setArrastando] = useState(null);
  const [alvo, setAlvo] = useState('');
  const hoje = hojeISO();

  const colunas = useMemo(() => {
    const q = semAcento(busca.trim());
    const sel = leads.filter((l) => (!categoria || l.categoria === categoria)
      && (!q || semAcento(`${l.nome} ${l.especialidade} ${l.bairro}`).includes(q)));
    return ETAPAS.map((e) => {
      const itens = sel.filter((l) => l.etapa === e.key)
        .sort((a, b) => (a.proximo_contato || '9999').localeCompare(b.proximo_contato || '9999')
          || b.ef.oportunidade - a.ef.oportunidade || a.nome.localeCompare(b.nome, 'pt-BR'));
      return { ...e, itens, total: itens.length };
    });
  }, [leads, busca, categoria]);

  function soltar(etapa) {
    const l = leads.find((x) => x.id === arrastando);
    setArrastando(null);
    setAlvo('');
    if (l && l.etapa !== etapa) onSalvar({ ...l, etapa });
  }

  return (
    <div className="pilha">
      <section className="cabecalho-secao">
        <div>
          <h1>Funil</h1>
          <p className="muted">Arraste um cartão para mudar a etapa, ou abra a ficha para registrar o contato.</p>
        </div>
        <div className="filtros compacto">
          <input className="campo busca" type="search" placeholder="Buscar no funil…" value={busca}
            onChange={(e) => setBusca(e.target.value)} aria-label="Buscar no funil" />
          <select className="campo" value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-label="Categoria">
            <option value="">Todas as categorias</option>
            {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      </section>

      <div className="quadro">
        {colunas.map((c) => (
          <section key={c.key} className={`coluna ${alvo === c.key ? 'alvo' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setAlvo(c.key); }}
            onDragLeave={() => setAlvo('')}
            onDrop={() => soltar(c.key)}
            aria-label={`${c.rotulo}: ${c.total} leads`}>
            <header className={`coluna-topo etapa-${c.key}`}>
              <span>{c.rotulo}</span>
              <span className="num">{c.total}</span>
            </header>
            <div className="coluna-itens">
              {c.itens.slice(0, LIMITE).map((l) => (
                <article key={l.id} className="cartao-lead" draggable
                  onDragStart={() => setArrastando(l.id)} onDragEnd={() => { setArrastando(null); setAlvo(''); }}
                  onClick={() => onAbrir(l)} onKeyDown={(e) => { if (e.key === 'Enter') onAbrir(l); }}
                  tabIndex={0} role="button" aria-label={`Abrir ${l.nome}`}>
                  <strong>{l.nome}</strong>
                  <span className="muted pequeno">{l.especialidade || l.area}</span>
                  <div className="cartao-lead-rodape">
                    <span className="pontos" title="Oportunidade">{l.ef.oportunidade}</span>
                    {l.ef.servicos.map((s) => <span key={s} className={`tag tag-${s.toLowerCase()}`}>{s}</span>)}
                    {l.proximo_contato && (
                      <span className={'data' + (l.proximo_contato < hoje ? ' atrasado' : l.proximo_contato === hoje ? ' hoje' : '')}>
                        {formatarData(l.proximo_contato)}
                      </span>
                    )}
                  </div>
                </article>
              ))}
              {c.total > LIMITE && (
                <p className="muted pequeno centro">+ {c.total - LIMITE} leads. Use a busca ou a lista de Leads.</p>
              )}
              {!c.total && <p className="muted pequeno centro">Nenhum lead aqui.</p>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
