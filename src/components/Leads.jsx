import { useEffect, useMemo, useState } from 'react';
import CanalBotao from './CanalBotao.jsx';
import { CANAIS, CATEGORIAS, ETAPAS, ROTULO_ETAPA, linkInstagram, linkSeguro, linkWhatsApp, semAcento } from '../lib/regras.js';

const POR_PAGINA = 50;
const SITUACOES = [
  { key: '', rotulo: 'Todas as situações' },
  { key: 'pendente', rotulo: 'Ainda não verificados' },
  { key: 'sem_site', rotulo: 'Sem site' },
  { key: 'sem_gmb', rotulo: 'Sem Google Meu Negócio' },
  { key: 'poucas', rotulo: 'Menos de 10 avaliações no Google' },
  { key: 'sem_doctoralia', rotulo: 'Fora da Doctoralia' },
  { key: 'sem_ads', rotulo: 'Não anunciam no Google' },
  { key: 'fixo', rotulo: 'Só telefone fixo' },
  { key: 'alta', rotulo: 'Oportunidade 4 ou mais' },
  { key: 'agendado', rotulo: 'Com próximo contato' },
];
// Filtros da linha embaixo dos títulos da tabela
const FILTRO_COLUNAS = { tel: '', wa: '', ig: '', nota: '', opor: '', ...Object.fromEntries(CANAIS.map((c) => ['c_' + c.key, ''])) };
const FILTRO_VAZIO = { busca: '', categoria: '', area: '', etapa: '', situacao: '', ordem: 'oportunidade', ...FILTRO_COLUNAS };

const OPCOES_TEL = [
  { key: '', rotulo: 'Todos' }, { key: 'fixo', rotulo: 'Só fixo' }, { key: 'celular', rotulo: 'Celular' },
  { key: 'whatsapp', rotulo: 'Com WhatsApp' }, { key: 'sem', rotulo: 'Sem telefone' },
];
const OPCOES_PREENCHIDO = [
  { key: '', rotulo: 'Todos' }, { key: 'sim', rotulo: 'Preenchido' }, { key: 'nao', rotulo: 'Em branco' },
];
const passaPreenchido = (valor, v) => !v || (v === 'sim') === Boolean(String(valor || '').trim());

// Célula que vira campo de texto ao clicar; grava ao sair do campo ou com Enter, Esc desfaz.
function CampoInline({ valor, rotulo, placeholder, link, onGravar }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState('');
  const comecar = () => { setTexto(valor || ''); setEditando(true); };
  const terminar = (gravar) => {
    setEditando(false);
    const novo = texto.trim();
    if (gravar && novo !== (valor || '')) onGravar(novo);
  };
  if (editando) {
    return (
      <input className="campo-inline" autoFocus value={texto} placeholder={placeholder} aria-label={rotulo}
        onChange={(e) => setTexto(e.target.value)} onBlur={() => terminar(true)}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') terminar(false); }} />
    );
  }
  return (
    <div className="inline">
      <button type="button" className={'inline-valor' + (valor ? '' : ' vazio')} onClick={comecar} title="Clique para editar" aria-label={`${rotulo}: ${valor || 'em branco'}. Clique para editar`}>
        {valor || '+ adicionar'}
      </button>
      {valor && link && <a href={link} target="_blank" rel="noopener noreferrer" className="pequeno">abrir</a>}
    </div>
  );
}

const OPCOES_CANAL = [
  { key: '', rotulo: 'Todos' }, { key: 'sim', rotulo: 'Tem' }, { key: 'nao', rotulo: 'Não tem' }, { key: 'vazio', rotulo: 'A verificar' },
];
const OPCOES_NOTA = [
  { key: '', rotulo: 'Todas' }, { key: 'n45', rotulo: '4,5 ou mais' }, { key: 'n40', rotulo: '4,0 a 4,4' },
  { key: 'n00', rotulo: 'Abaixo de 4,0' }, { key: 'poucas', rotulo: 'Menos de 10 avaliações' },
  { key: 'muitas', rotulo: '10 avaliações ou mais' }, { key: 'sem_nota', rotulo: 'Perfil sem nota' },
  { key: 'nao_achado', rotulo: 'Perfil não achado' }, { key: 'nao_consultado', rotulo: 'Não consultado' },
];
const OPCOES_OPOR = [
  { key: '', rotulo: 'Todas' }, { key: 'alta', rotulo: '4 ou mais' }, { key: 'media', rotulo: '2 a 3' }, { key: 'baixa', rotulo: '0 a 1' },
];

function passaTel(l, v) {
  if (v === 'fixo') return l.tipo_telefone === 'Fixo' && !l.whatsapp;
  if (v === 'celular') return l.tipo_telefone === 'Celular';
  if (v === 'whatsapp') return Boolean(l.whatsapp);
  if (v === 'sem') return !l.telefone && !l.whatsapp;
  return true;
}

function passaCanal(l, key, v) {
  if (!v) return true;
  const atual = l.ef.canais[key] || 'vazio';
  return atual === v;
}

function passaNota(l, v) {
  const g = l.ef.google;
  const achou = g && l.ef.canais.gmb === 'sim' && g.nome_google;
  const nota = g?.nota;
  switch (v) {
    case 'n45': return nota != null && nota >= 4.5;
    case 'n40': return nota != null && nota >= 4 && nota < 4.5;
    case 'n00': return nota != null && nota < 4;
    case 'poucas': return Boolean(achou) && (g.avaliacoes ?? 0) < 10;
    case 'muitas': return Boolean(achou) && (g.avaliacoes ?? 0) >= 10;
    case 'sem_nota': return Boolean(achou) && nota == null;
    case 'nao_achado': return Boolean(g) && !achou;
    case 'nao_consultado': return !g;
    default: return true;
  }
}

function passaOpor(l, v) {
  const o = l.ef.oportunidade;
  if (v === 'alta') return o >= 4;
  if (v === 'media') return o >= 2 && o <= 3;
  if (v === 'baixa') return o <= 1;
  return true;
}

function FiltroColuna({ rotulo, valor, opcoes, onChange }) {
  return (
    <select className={'filtro-coluna' + (valor ? ' ativo' : '')} value={valor} onChange={onChange} aria-label={`Filtrar ${rotulo}`}>
      {opcoes.map((o) => <option key={o.key} value={o.key}>{o.rotulo}</option>)}
    </select>
  );
}

function passa(l, s) {
  switch (s) {
    case 'pendente': return !l.ef.verificado;
    case 'sem_site': return l.ef.canais.site === 'nao';
    case 'sem_gmb': return l.ef.canais.gmb === 'nao';
    case 'poucas': return l.ef.poucas;
    case 'sem_doctoralia': return l.ef.canais.doctoralia === 'nao';
    case 'sem_ads': return l.ef.canais.ads === 'nao';
    case 'fixo': return l.ef.fixo;
    case 'alta': return l.ef.oportunidade >= 4;
    case 'agendado': return Boolean(l.proximo_contato);
    default: return true;
  }
}

function csv(linhas) {
  const cab = ['nome', 'categoria', 'especialidade', 'area', 'telefone', 'tipo_telefone', 'whatsapp', 'instagram', 'email', 'bairro',
    'etapa', 'oportunidade', 'servicos', ...CANAIS.map((c) => c.key), 'nota_google', 'avaliacoes_google', 'proximo_contato', 'observacoes'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const corpo = linhas.map((l) => [l.nome, l.categoria, l.especialidade, l.area, l.telefone, l.tipo_telefone, l.whatsapp, l.instagram, l.email,
    l.bairro, ROTULO_ETAPA[l.etapa], l.ef.oportunidade, l.ef.servicos.join(' '), ...CANAIS.map((c) => l.ef.canais[c.key]),
    l.ef.google?.nota ?? '', l.ef.google?.avaliacoes ?? '', l.proximo_contato || '', l.observacoes].map(esc).join(';'));
  return '﻿' + [cab.join(';'), ...corpo].join('\r\n');
}

export default function Leads({ leads, onAbrir, onSalvar, filtroInicial }) {
  const [f, setF] = useState(FILTRO_VAZIO);
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    if (filtroInicial) { setF({ ...FILTRO_VAZIO, ...filtroInicial }); setPagina(1); }
  }, [filtroInicial]);

  const muda = (campo) => (e) => { setF((x) => ({ ...x, [campo]: e.target.value })); setPagina(1); };

  const areas = useMemo(() => [...new Set(leads.map((l) => l.area).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [leads]);

  const calculados = useMemo(() => {
    const q = semAcento(f.busca.trim());
    const out = leads.filter((l) => (!f.categoria || l.categoria === f.categoria)
      && (!f.area || l.area === f.area)
      && (!f.etapa || l.etapa === f.etapa)
      && passa(l, f.situacao)
      && passaTel(l, f.tel)
      && passaPreenchido(l.whatsapp, f.wa)
      && passaPreenchido(l.instagram, f.ig)
      && CANAIS.every((c) => passaCanal(l, c.key, f['c_' + c.key]))
      && passaNota(l, f.nota)
      && passaOpor(l, f.opor)
      && (!q || semAcento([l.nome, l.especialidade, l.area, l.bairro, l.telefone, l.whatsapp, l.instagram, l.email].join(' ')).includes(q)));
    const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
    if (f.ordem === 'nome') out.sort(porNome);
    else if (f.ordem === 'recentes') out.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
    else if (f.ordem === 'nota') out.sort((a, b) => (b.ef.google?.nota ?? -1) - (a.ef.google?.nota ?? -1) || (b.ef.google?.avaliacoes ?? -1) - (a.ef.google?.avaliacoes ?? -1) || porNome(a, b));
    else if (f.ordem === 'nota_baixa') out.sort((a, b) => (a.ef.google?.nota ?? 99) - (b.ef.google?.nota ?? 99) || porNome(a, b));
    else if (f.ordem === 'avaliacoes') out.sort((a, b) => (b.ef.google?.avaliacoes ?? -1) - (a.ef.google?.avaliacoes ?? -1) || porNome(a, b));
    else if (f.ordem === 'contato') out.sort((a, b) => (a.proximo_contato || '9999').localeCompare(b.proximo_contato || '9999') || porNome(a, b));
    else out.sort((a, b) => b.ef.oportunidade - a.ef.oportunidade || porNome(a, b));
    return out;
  }, [leads, f]);

  // A lista só se reorganiza quando muda um filtro, a ordem, a quantidade de leads ou uma
  // varredura nova chega. Editar um lead na tabela não tira a linha do lugar.
  const consultados = leads.reduce((n, l) => n + (l.ef.google ? 1 : 0), 0);
  const chave = JSON.stringify(f) + '|' + leads.length + '|' + consultados;
  const [foto, setFoto] = useState({ chave: null, ids: [] });
  let ids = foto.ids;
  if (foto.chave !== chave) {
    ids = calculados.map((l) => l.id);
    setFoto({ chave, ids });
  }
  const porId = useMemo(() => new Map(leads.map((l) => [l.id, l])), [leads]);
  const filtrados = ids.map((id) => porId.get(id)).filter(Boolean);

  const visiveis = filtrados.slice(0, pagina * POR_PAGINA);
  const filtrando = JSON.stringify({ ...f, ordem: '' }) !== JSON.stringify({ ...FILTRO_VAZIO, ordem: '' });

  function exportar() {
    const blob = new Blob([csv(filtrados)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="pilha">
      <section className="cabecalho-secao">
        <div>
          <h1>Leads</h1>
          <p className="muted">Clique num canal para marcar Sim ou Não. Clique no nome para abrir a ficha completa.</p>
        </div>
        <button type="button" className="btn" onClick={exportar}>Exportar CSV ({filtrados.length})</button>
      </section>

      <section className="cartao">
        <div className="filtros">
          <input className="campo busca" type="search" placeholder="Buscar nome, especialidade, bairro, telefone…"
            value={f.busca} onChange={muda('busca')} aria-label="Buscar" />
          <select className="campo" value={f.categoria} onChange={muda('categoria')} aria-label="Categoria">
            <option value="">Todas as categorias</option>
            {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className="campo" value={f.area} onChange={muda('area')} aria-label="Área">
            <option value="">Todas as áreas</option>
            {areas.map((a) => <option key={a}>{a}</option>)}
          </select>
          <select className="campo" value={f.etapa} onChange={muda('etapa')} aria-label="Etapa">
            <option value="">Todas as etapas</option>
            {ETAPAS.map((e) => <option key={e.key} value={e.key}>{e.rotulo}</option>)}
          </select>
          <select className="campo" value={f.situacao} onChange={muda('situacao')} aria-label="Situação">
            {SITUACOES.map((s) => <option key={s.key} value={s.key}>{s.rotulo}</option>)}
          </select>
          <select className="campo" value={f.ordem} onChange={muda('ordem')} aria-label="Ordenar">
            <option value="oportunidade">Maior oportunidade</option>
            <option value="nota">Maior nota Google</option>
            <option value="nota_baixa">Menor nota Google</option>
            <option value="avaliacoes">Mais avaliações no Google</option>
            <option value="contato">Próximo contato</option>
            <option value="recentes">Alterados recentemente</option>
            <option value="nome">Nome (A–Z)</option>
          </select>
          {filtrando && <button type="button" className="btn fantasma" onClick={() => { setF(FILTRO_VAZIO); setPagina(1); }}>Limpar filtros</button>}
        </div>

        <div className="rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Telefone</th>
                <th>WhatsApp</th>
                <th>Instagram</th>
                <th>Etapa</th>
                {CANAIS.map((c) => <th key={c.key}>{c.curto}</th>)}
                <th>Nota Google</th>
                <th>Oportunidade</th>
                <th>Pesquisar</th>
              </tr>
              <tr className="linha-filtros">
                <th />
                <th><FiltroColuna rotulo="telefone" valor={f.tel} opcoes={OPCOES_TEL} onChange={muda('tel')} /></th>
                <th><FiltroColuna rotulo="WhatsApp" valor={f.wa} opcoes={OPCOES_PREENCHIDO} onChange={muda('wa')} /></th>
                <th><FiltroColuna rotulo="Instagram" valor={f.ig} opcoes={OPCOES_PREENCHIDO} onChange={muda('ig')} /></th>
                <th>
                  <FiltroColuna rotulo="etapa" valor={f.etapa} onChange={muda('etapa')}
                    opcoes={[{ key: '', rotulo: 'Todas' }, ...ETAPAS.map((e) => ({ key: e.key, rotulo: e.rotulo }))]} />
                </th>
                {CANAIS.map((c) => (
                  <th key={c.key}>
                    <FiltroColuna rotulo={c.rotulo} valor={f['c_' + c.key]} opcoes={OPCOES_CANAL} onChange={muda('c_' + c.key)} />
                  </th>
                ))}
                <th><FiltroColuna rotulo="nota Google" valor={f.nota} opcoes={OPCOES_NOTA} onChange={muda('nota')} /></th>
                <th><FiltroColuna rotulo="oportunidade" valor={f.opor} opcoes={OPCOES_OPOR} onChange={muda('opor')} /></th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l) => {
                const wa = linkWhatsApp(l);
                const esp = l.especialidade || '';
                const semTitulo = l.nome.replace(/^Dra?\.\s*/, '');
                return (
                  <tr key={l.id}>
                    <td>
                      <button type="button" className="link nome" onClick={() => onAbrir(l)}>{l.nome}</button>
                      <div className="muted pequeno">{[esp, l.area !== esp ? l.area : '', l.bairro].filter(Boolean).join(' · ')}</div>
                    </td>
                    <td className="nowrap">
                      {l.telefone || '—'}
                      <div className="muted pequeno">{l.tipo_telefone}</div>
                    </td>
                    <td className="nowrap">
                      <CampoInline valor={l.whatsapp} rotulo={`WhatsApp de ${l.nome}`} placeholder="(32) 99999-0000"
                        link={l.whatsapp ? linkWhatsApp({ whatsapp: l.whatsapp }) : ''}
                        onGravar={(v) => onSalvar({ ...l, whatsapp: v })} />
                    </td>
                    <td className="nowrap">
                      <CampoInline valor={l.instagram} rotulo={`Instagram de ${l.nome}`} placeholder="@perfil"
                        link={linkInstagram(l.instagram)}
                        onGravar={(v) => onSalvar({ ...l, instagram: v })} />
                    </td>
                    <td>
                      <select className={`etapa etapa-${l.etapa}`} value={l.etapa} aria-label={`Etapa de ${l.nome}`}
                        onChange={(e) => onSalvar({ ...l, etapa: e.target.value })}>
                        {ETAPAS.map((e) => <option key={e.key} value={e.key}>{e.rotulo}</option>)}
                      </select>
                    </td>
                    {CANAIS.map((c) => (
                      <td key={c.key}><CanalBotao lead={l} canal={c.key} rotuloCanal={c.rotulo} onSalvar={onSalvar} /></td>
                    ))}
                    <td className="nowrap">
                      {l.ef.google && l.ef.google.nota != null ? `★ ${l.ef.google.nota.toLocaleString('pt-BR')} (${l.ef.google.avaliacoes ?? 0})`
                        : <span className="muted">{!l.ef.google ? '—' : l.ef.canais.gmb === 'sim' && l.ef.google.nome_google ? 'sem nota' : 'não achado'}</span>}
                      {l.ef.google?.confianca === 'media' && <div className="muted pequeno">confira o perfil</div>}
                    </td>
                    <td>
                      <span className="pontos">{l.ef.oportunidade}</span>
                      <div>{l.ef.servicos.map((s) => <span key={s} className={`tag tag-${s.toLowerCase()}`}>{s}</span>)}</div>
                    </td>
                    <td className="links">
                      <a href={'https://www.google.com/search?q=' + encodeURIComponent(`${l.nome} ${esp} ${l.cidade || 'Muriaé'}`)} target="_blank" rel="noopener noreferrer">Google</a>
                      <a href={'https://www.google.com/search?q=' + encodeURIComponent('site:doctoralia.com.br ' + semTitulo)} target="_blank" rel="noopener noreferrer">Doctoralia</a>
                      {linkSeguro(l.ef.google?.maps_url) && <a href={l.ef.google.maps_url} target="_blank" rel="noopener noreferrer">Maps</a>}
                      {wa && <a href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                    </td>
                  </tr>
                );
              })}
              {!visiveis.length && (
                <tr><td colSpan={13} className="vazio">Nenhum lead com esses filtros.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="paginacao">
          <span className="muted">Mostrando {visiveis.length} de {filtrados.length}</span>
          {visiveis.length < filtrados.length && (
            <button type="button" className="btn" onClick={() => setPagina((p) => p + 1)}>Mostrar mais {POR_PAGINA}</button>
          )}
        </div>
      </section>
    </div>
  );
}
