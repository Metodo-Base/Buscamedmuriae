import { useMemo, useState } from 'react';
import { CANAIS, CATEGORIAS, EM_NEGOCIACAO, ETAPAS, ROTULO_ETAPA, formatarData, hojeISO } from '../lib/regras.js';

const fmt = new Intl.NumberFormat('pt-BR');

function Barra({ valor, max, cor }) {
  return (
    <span className="barra-trilho">
      <span className="barra" style={{ width: `${max ? (valor / max) * 100 : 0}%`, background: cor }} />
    </span>
  );
}

export default function Painel({ leads, onAbrir, irPara }) {
  const [categoria, setCategoria] = useState('');
  const sel = useMemo(() => leads.filter((l) => !categoria || l.categoria === categoria), [leads, categoria]);

  const n = useMemo(() => {
    const conta = (f) => sel.filter(f).length;
    const r = {
      total: sel.length,
      negociacao: conta((l) => EM_NEGOCIACAO.includes(l.etapa)),
      fechados: conta((l) => l.etapa === 'fechado'),
      verificados: conta((l) => l.ef.verificado),
      fixo: conta((l) => l.ef.fixo),
      consultados: conta((l) => l.ef.google),
      poucas: conta((l) => l.ef.poucas),
      alta: conta((l) => l.ef.oportunidade >= 4),
    };
    CANAIS.forEach(({ key }) => {
      r[key + '_sim'] = conta((l) => l.ef.canais[key] === 'sim');
      r[key + '_nao'] = conta((l) => l.ef.canais[key] === 'nao');
    });
    return r;
  }, [sel]);

  const porEtapa = useMemo(() => ETAPAS.map((e) => ({ ...e, total: sel.filter((l) => l.etapa === e.key).length })), [sel]);
  const porArea = useMemo(() => {
    const m = new Map();
    sel.forEach((l) => m.set(l.area || 'Sem área', (m.get(l.area || 'Sem área') || 0) + 1));
    return [...m.entries()].map(([area, total]) => ({ area, total })).sort((a, b) => b.total - a.total).slice(0, 12);
  }, [sel]);

  const hoje = hojeISO();
  const agenda = useMemo(() => sel.filter((l) => l.proximo_contato && !['fechado', 'perdido'].includes(l.etapa))
    .sort((a, b) => a.proximo_contato.localeCompare(b.proximo_contato)).slice(0, 8), [sel]);
  const melhores = useMemo(() => sel.filter((l) => l.etapa === 'novo')
    .sort((a, b) => b.ef.oportunidade - a.ef.oportunidade || a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, 8), [sel]);

  const maxEtapa = Math.max(1, ...porEtapa.map((e) => e.total));
  const maxArea = Math.max(1, ...porArea.map((a) => a.total));

  const kpis = [
    { rotulo: 'Leads', valor: n.total, sub: 'na seleção', ir: {} },
    { rotulo: 'Em negociação', valor: n.negociacao, sub: 'contatados, reunião ou proposta', aba: 'funil' },
    { rotulo: 'Fechados', valor: n.fechados, sub: 'clientes conquistados', ir: { etapa: 'fechado' } },
    { rotulo: 'Oportunidade alta', valor: n.alta, sub: 'pontuação 4 ou mais', ir: { situacao: 'alta' } },
    { rotulo: 'Sem site', valor: n.site_nao, sub: `${fmt.format(n.site_sim)} têm site`, ir: { situacao: 'sem_site' } },
    { rotulo: 'Sem Google Meu Negócio', valor: n.gmb_nao, sub: `${fmt.format(n.poucas)} com menos de 10 avaliações`, ir: { situacao: 'sem_gmb' } },
    { rotulo: 'Só telefone fixo', valor: n.fixo, sub: 'sem WhatsApp: público da IA', ir: { situacao: 'fixo' } },
    { rotulo: 'Verificados', valor: n.verificados, sub: `${fmt.format(n.consultados)} consultados no Google`, ir: { situacao: 'pendente' } },
  ];

  return (
    <div className="pilha">
      <section className="cabecalho-secao">
        <div>
          <h1>Painel de prospecção</h1>
          <p className="muted">
            {fmt.format(n.total)} leads, {fmt.format(n.negociacao)} em negociação e {fmt.format(n.fechados)} fechados.
            {' '}{fmt.format(n.fixo)} atendem só por telefone fixo.
          </p>
        </div>
        <div className="chips" role="group" aria-label="Categoria">
          {['', ...CATEGORIAS].map((c) => (
            <button key={c || 'todas'} type="button" className={'chip' + (categoria === c ? ' ativo' : '')}
              aria-pressed={categoria === c} onClick={() => setCategoria(c)}>
              {c || 'Todas'}
            </button>
          ))}
        </div>
      </section>

      <section className="kpis">
        {kpis.map((k) => (
          <button key={k.rotulo} type="button" className="cartao kpi"
            onClick={() => (k.aba ? irPara(k.aba) : irPara('leads', { ...k.ir, categoria }))}>
            <span className="kpi-rotulo">{k.rotulo}</span>
            <span className="kpi-valor">{fmt.format(k.valor)}</span>
            <span className="kpi-sub">{k.sub}</span>
          </button>
        ))}
      </section>

      <div className="grade2">
        <section className="cartao">
          <h2>Funil</h2>
          <p className="muted pequeno">Leads em cada etapa da negociação.</p>
          <div className="linhas-barra">
            {porEtapa.map((e) => (
              <button key={e.key} type="button" className="linha-barra" onClick={() => irPara('leads', { etapa: e.key, categoria })}>
                <span>{e.rotulo}</span>
                <Barra valor={e.total} max={maxEtapa} cor={`var(--etapa-${e.key})`} />
                <span className="num">{fmt.format(e.total)}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="cartao">
          <h2>Presença digital</h2>
          <div className="legenda">
            <span><i style={{ background: 'var(--ok)' }} />Tem</span>
            <span><i style={{ background: 'var(--ruim)' }} />Não tem</span>
            <span><i style={{ background: 'var(--trilho)' }} />A verificar</span>
          </div>
          {CANAIS.map((c) => {
            const sim = n[c.key + '_sim'];
            const nao = n[c.key + '_nao'];
            const tot = n.total || 1;
            return (
              <div key={c.key} className="canal-linha">
                <div className="canal-topo">
                  <span>{c.rotulo}</span>
                  <span className="muted">{fmt.format(sim)} têm · {fmt.format(nao)} não · {fmt.format(n.total - sim - nao)} a verificar</span>
                </div>
                <div className="pilha-barra" role="img" aria-label={`${c.rotulo}: ${sim} têm, ${nao} não têm`}>
                  <span style={{ width: `${(sim / tot) * 100}%`, background: 'var(--ok)' }} />
                  <span style={{ width: `${(nao / tot) * 100}%`, background: 'var(--ruim)' }} />
                </div>
              </div>
            );
          })}
        </section>
      </div>

      <div className="grade3">
        <section className="cartao">
          <h2>Próximos contatos</h2>
          {agenda.length ? (
            <ul className="lista-simples">
              {agenda.map((l) => (
                <li key={l.id}>
                  <button type="button" className="link" onClick={() => onAbrir(l)}>{l.nome}</button>
                  <span className={'data' + (l.proximo_contato < hoje ? ' atrasado' : l.proximo_contato === hoje ? ' hoje' : '')}>
                    {l.proximo_contato < hoje ? 'Atrasado · ' : l.proximo_contato === hoje ? 'Hoje · ' : ''}{formatarData(l.proximo_contato)}
                  </span>
                  <span className="muted pequeno">{ROTULO_ETAPA[l.etapa]}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Nenhum contato agendado. Defina o próximo contato na ficha de um lead.</p>
          )}
        </section>

        <section className="cartao">
          <h2>Melhores para abordar</h2>
          <p className="muted pequeno">Leads novos com maior pontuação de oportunidade.</p>
          <ul className="lista-simples">
            {melhores.map((l) => (
              <li key={l.id}>
                <button type="button" className="link" onClick={() => onAbrir(l)}>{l.nome}</button>
                <span className="pontos">{l.ef.oportunidade}</span>
                <span className="muted pequeno">{l.ef.servicos.join(' · ') || l.especialidade}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="cartao">
          <h2>Leads por área</h2>
          <div className="linhas-barra">
            {porArea.map((a) => (
              <button key={a.area} type="button" className="linha-barra" onClick={() => irPara('leads', { area: a.area, categoria })}>
                <span>{a.area}</span>
                <Barra valor={a.total} max={maxArea} cor="var(--destaque)" />
                <span className="num">{fmt.format(a.total)}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
