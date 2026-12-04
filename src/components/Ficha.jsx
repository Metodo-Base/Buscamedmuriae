import { useEffect, useState } from 'react';
import { store } from '../lib/store.js';
import {
  CANAIS, CATEGORIAS, ETAPAS, NOMES_AREAS, ORIGENS, SERVICOS, TIPOS_INTERACAO,
  areaDe, enriquecer, formatarData, leadVazio, linkSeguro, linkWhatsApp,
} from '../lib/regras.js';

const ROTULO_TIPO = Object.fromEntries(TIPOS_INTERACAO.map((t) => [t.key, t.rotulo]));

function Campo({ rotulo, children, largo }) {
  return (
    <label className={'campo-rotulado' + (largo ? ' largo' : '')}>
      <span>{rotulo}</span>
      {children}
    </label>
  );
}

export default function Ficha({ lead, onFechar, onSalvar, onExcluir, onVarrer }) {
  const novo = !lead.id;
  const [form, setForm] = useState(() => ({ ...leadVazio(), ...lead }));
  const [salvando, setSalvando] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [interacoes, setInteracoes] = useState([]);
  const [nova, setNova] = useState({ tipo: 'whatsapp', descricao: '' });

  useEffect(() => { setForm({ ...leadVazio(), ...lead }); }, [lead]);

  useEffect(() => {
    if (!lead.id) { setInteracoes([]); return; }
    let vivo = true;
    store.listarInteracoes(lead.id).then((r) => { if (vivo) setInteracoes(r); }).catch(() => {});
    return () => { vivo = false; };
  }, [lead.id]);

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onFechar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);

  const muda = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));
  const mudaEspecialidade = (e) => {
    const especialidade = e.target.value;
    setForm((f) => ({ ...f, especialidade, area: areaDe(especialidade, f.categoria) }));
  };
  const alternaInteresse = (k) => setForm((f) => ({
    ...f, interesse: f.interesse?.includes(k) ? f.interesse.filter((x) => x !== k) : [...(f.interesse || []), k],
  }));

  const ef = lead.ef || enriquecer(form, null).ef;
  const wa = linkWhatsApp(form);

  async function salvar(e) {
    e?.preventDefault();
    if (!form.nome.trim()) return;
    setSalvando(true);
    try {
      const { ef: _ef, ...dados } = form; // eslint-disable-line no-unused-vars
      await onSalvar({ ...dados, nome: dados.nome.trim(), valor_estimado: dados.valor_estimado === '' ? null : dados.valor_estimado });
    } catch { /* aviso já mostrado */ } finally {
      setSalvando(false);
    }
  }

  async function registrar(e) {
    e.preventDefault();
    if (!nova.descricao.trim() || !lead.id) return;
    const i = await store.adicionarInteracao({ lead_id: lead.id, tipo: nova.tipo, descricao: nova.descricao.trim() });
    setInteracoes((xs) => [i, ...xs]);
    setNova((n) => ({ ...n, descricao: '' }));
    if (form.etapa === 'novo') {
      const atualizado = { ...form, etapa: 'contatado' };
      setForm(atualizado);
      const { ef: _ef, ...dados } = atualizado; // eslint-disable-line no-unused-vars
      onSalvar(dados);
    }
  }

  async function apagarInteracao(id) {
    await store.excluirInteracao(id);
    setInteracoes((xs) => xs.filter((x) => x.id !== id));
  }

  return (
    <div className="fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <aside className="ficha" role="dialog" aria-modal="true" aria-label={novo ? 'Novo lead' : `Ficha de ${lead.nome}`}>
        <header className="ficha-topo">
          <div>
            <h2>{novo ? 'Novo lead' : lead.nome}</h2>
            {!novo && (
              <p className="muted pequeno">
                {[lead.especialidade, lead.area, ORIGENS.find((o) => o.key === lead.origem)?.rotulo].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
          <button type="button" className="btn fantasma" onClick={onFechar} aria-label="Fechar">✕</button>
        </header>

        <form className="ficha-corpo" onSubmit={salvar}>
          <fieldset>
            <legend>Prospecção</legend>
            <div className="campos">
              <Campo rotulo="Etapa">
                <select className="campo" value={form.etapa} onChange={muda('etapa')}>
                  {ETAPAS.map((x) => <option key={x.key} value={x.key}>{x.rotulo}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Próximo contato">
                <input className="campo" type="date" value={form.proximo_contato || ''} onChange={muda('proximo_contato')} />
              </Campo>
              <Campo rotulo="Valor estimado (R$)">
                <input className="campo" type="number" min="0" step="50" value={form.valor_estimado ?? ''} onChange={muda('valor_estimado')} />
              </Campo>
              <Campo rotulo="Origem">
                <select className="campo" value={form.origem} onChange={muda('origem')}>
                  {ORIGENS.map((o) => <option key={o.key} value={o.key}>{o.rotulo}</option>)}
                </select>
              </Campo>
              <div className="campo-rotulado largo">
                <span>Interesse</span>
                <div className="chips">
                  {SERVICOS.map((s) => (
                    <button key={s.key} type="button" className={'chip' + (form.interesse?.includes(s.key) ? ' ativo' : '')}
                      aria-pressed={form.interesse?.includes(s.key)} onClick={() => alternaInteresse(s.key)}>{s.rotulo}</button>
                  ))}
                </div>
              </div>
              <Campo rotulo="Observações" largo>
                <textarea className="campo" rows={3} value={form.observacoes} onChange={muda('observacoes')} />
              </Campo>
            </div>
          </fieldset>

          <fieldset>
            <legend>Dados</legend>
            <div className="campos">
              <Campo rotulo="Nome *" largo>
                <input className="campo" required value={form.nome} onChange={muda('nome')} placeholder="Dr. Fulano de Tal ou Clínica X" />
              </Campo>
              <Campo rotulo="Categoria">
                <select className="campo" value={form.categoria} onChange={muda('categoria')}>
                  {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Especialidade">
                <input className="campo" value={form.especialidade} onChange={mudaEspecialidade} placeholder="Cardiologista" />
              </Campo>
              <Campo rotulo="Área">
                <select className="campo" value={form.area} onChange={muda('area')}>
                  <option value="">—</option>
                  {NOMES_AREAS.map((a) => <option key={a}>{a}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Registro (CRM, CRO…)">
                <input className="campo" value={form.registro} onChange={muda('registro')} />
              </Campo>
              <Campo rotulo="Telefone">
                <input className="campo" value={form.telefone} onChange={muda('telefone')} placeholder="(32) 3721-0000" />
              </Campo>
              <Campo rotulo="WhatsApp">
                <input className="campo" value={form.whatsapp} onChange={muda('whatsapp')} placeholder="(32) 99999-0000" />
              </Campo>
              <Campo rotulo="E-mail">
                <input className="campo" type="email" value={form.email} onChange={muda('email')} />
              </Campo>
              <Campo rotulo="Instagram">
                <input className="campo" value={form.instagram} onChange={muda('instagram')} placeholder="@perfil" />
              </Campo>
              <Campo rotulo="Endereço" largo>
                <input className="campo" value={form.endereco} onChange={muda('endereco')} />
              </Campo>
              <Campo rotulo="Bairro">
                <input className="campo" value={form.bairro} onChange={muda('bairro')} />
              </Campo>
              <Campo rotulo="Cidade">
                <input className="campo" value={form.cidade} onChange={muda('cidade')} />
              </Campo>
            </div>
            <div className="links">
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>}
              {form.email && <a href={'mailto:' + form.email}>Enviar e-mail</a>}
              {linkSeguro(form.link_guia) && <a href={form.link_guia} target="_blank" rel="noopener noreferrer">Página no Guia</a>}
            </div>
          </fieldset>

          {!novo && (
            <fieldset>
              <legend>Presença digital</legend>
              <div className="canais-ficha">
                {CANAIS.map((c) => (
                  <label key={c.key} className="campo-rotulado">
                    <span>{c.rotulo}{ef.origem[c.key] === 'auto' && !form['canal_' + c.key] ? ' (auto)' : ''}</span>
                    <select className={`campo canal-sel ${form['canal_' + c.key] || ef.canais[c.key]}`}
                      value={form['canal_' + c.key] || ''} onChange={muda('canal_' + c.key)}>
                      <option value="">{ef.origem[c.key] === 'auto' ? `Varredura: ${ef.canais[c.key] === 'sim' ? 'Sim' : 'Não'}` : 'A verificar'}</option>
                      <option value="sim">Sim</option>
                      <option value="nao">Não</option>
                    </select>
                  </label>
                ))}
              </div>
              <div className="google-linha">
                {ef.google ? (
                  <p className="muted pequeno">
                    Google: {ef.google.nome_google || 'perfil não encontrado'}
                    {ef.google.confianca === 'media' && ' (confira o perfil)'}
                    {ef.google.nota != null && ` · ★ ${ef.google.nota.toLocaleString('pt-BR')} (${ef.google.avaliacoes ?? 0} avaliações)`}
                    {ef.google.consultado_em && ` · consultado em ${formatarData(ef.google.consultado_em)}`}
                    {linkSeguro(ef.google.maps_url) && <> · <a href={ef.google.maps_url} target="_blank" rel="noopener noreferrer">Maps</a></>}
                    {linkSeguro(ef.google.site_url) && <> · <a href={ef.google.site_url} target="_blank" rel="noopener noreferrer">site do perfil</a></>}
                  </p>
                ) : (
                  <p className="muted pequeno">Ainda não consultado na varredura do Google.</p>
                )}
                {onVarrer && (
                  <button type="button" className="btn" disabled={buscando}
                    onClick={async () => { setBuscando(true); try { await onVarrer(lead); } finally { setBuscando(false); } }}>
                    {buscando ? 'Buscando…' : ef.google ? 'Buscar de novo' : 'Buscar no Google'}
                  </button>
                )}
              </div>
              <p className="pequeno">
                Oportunidade <span className="pontos">{ef.oportunidade}</span>
                {ef.servicos.map((s) => <span key={s} className={`tag tag-${s.toLowerCase()}`}>{s}</span>)}
              </p>
            </fieldset>
          )}

          <div className="ficha-acoes">
            <button type="submit" className="btn primario" disabled={salvando || !form.nome.trim()}>
              {salvando ? 'Salvando…' : novo ? 'Cadastrar lead' : 'Salvar alterações'}
            </button>
            {!novo && (
              <button type="button" className="btn perigo"
                onClick={() => { if (window.confirm(`Excluir ${lead.nome} e todo o histórico? Não dá para desfazer.`)) onExcluir(lead.id); }}>
                Excluir lead
              </button>
            )}
          </div>
        </form>

        {!novo && (
          <section className="historico">
            <h3>Histórico de contatos</h3>
            <form className="nova-interacao" onSubmit={registrar}>
              <select className="campo" value={nova.tipo} onChange={(e) => setNova((n) => ({ ...n, tipo: e.target.value }))} aria-label="Tipo de contato">
                {TIPOS_INTERACAO.map((t) => <option key={t.key} value={t.key}>{t.rotulo}</option>)}
              </select>
              <input className="campo" value={nova.descricao} placeholder="O que aconteceu? Ex.: falei com a secretária, pediu proposta"
                onChange={(e) => setNova((n) => ({ ...n, descricao: e.target.value }))} aria-label="Descrição do contato" />
              <button type="submit" className="btn" disabled={!nova.descricao.trim()}>Registrar</button>
            </form>
            {interacoes.length ? (
              <ul className="linha-tempo">
                {interacoes.map((i) => (
                  <li key={i.id}>
                    <div>
                      <strong>{ROTULO_TIPO[i.tipo] || i.tipo}</strong>
                      <span className="muted pequeno"> · {new Date(i.data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
                    </div>
                    <p>{i.descricao}</p>
                    <button type="button" className="link pequeno" onClick={() => apagarInteracao(i.id)}>apagar</button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted pequeno">Nenhum contato registrado. O primeiro registro move o lead para “Contatado”.</p>
            )}
          </section>
        )}
      </aside>
    </div>
  );
}
