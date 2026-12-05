// Regras de negócio da prospecção: canais, etapas, áreas, telefone e pontuação.

export const CANAIS = [
  { key: 'site', rotulo: 'Site próprio', curto: 'Site' },
  { key: 'gmb', rotulo: 'Google Meu Negócio', curto: 'Google' },
  { key: 'doctoralia', rotulo: 'Doctoralia', curto: 'Doctoralia' },
  { key: 'outras', rotulo: 'Outras plataformas', curto: 'Outras' },
  { key: 'ads', rotulo: 'Google Ads', curto: 'Ads' },
];

export const ETAPAS = [
  { key: 'novo', rotulo: 'Novo' },
  { key: 'contatado', rotulo: 'Contatado' },
  { key: 'reuniao', rotulo: 'Reunião marcada' },
  { key: 'proposta', rotulo: 'Proposta enviada' },
  { key: 'fechado', rotulo: 'Fechado' },
  { key: 'perdido', rotulo: 'Perdido' },
];
export const ROTULO_ETAPA = Object.fromEntries(ETAPAS.map((e) => [e.key, e.rotulo]));
export const EM_NEGOCIACAO = ['contatado', 'reuniao', 'proposta'];

export const SERVICOS = [
  { key: 'ia', rotulo: 'Atendimento com IA' },
  { key: 'site', rotulo: 'Site' },
  { key: 'google', rotulo: 'Google (perfil e Ads)' },
];

export const CATEGORIAS = ['Médicos', 'Clínicas', 'Dentistas', 'Especialistas', 'Farmácias', 'Hospitais'];

export const ORIGENS = [
  { key: 'guia', rotulo: 'Guia Médico' },
  { key: 'manual', rotulo: 'Cadastro manual' },
  { key: 'indicacao', rotulo: 'Indicação' },
  { key: 'outro', rotulo: 'Outro' },
];

export const TIPOS_INTERACAO = [
  { key: 'ligacao', rotulo: 'Ligação' },
  { key: 'whatsapp', rotulo: 'WhatsApp' },
  { key: 'email', rotulo: 'E-mail' },
  { key: 'visita', rotulo: 'Visita' },
  { key: 'reuniao', rotulo: 'Reunião' },
  { key: 'nota', rotulo: 'Anotação' },
];

// Colunas da tabela leads (o resto do objeto é calculado e não vai para o banco)
export const COLUNAS_LEAD = [
  'id', 'codigo', 'nome', 'categoria', 'especialidade', 'area', 'registro', 'telefone', 'tipo_telefone',
  'whatsapp', 'email', 'instagram', 'endereco', 'bairro', 'cidade', 'link_guia', 'origem', 'etapa', 'interesse',
  'canal_site', 'canal_gmb', 'canal_doctoralia', 'canal_outras', 'canal_ads',
  'proximo_contato', 'valor_estimado', 'observacoes', 'created_at', 'updated_at',
];

export function limparLead(lead) {
  const out = {};
  COLUNAS_LEAD.forEach((c) => { if (lead[c] !== undefined) out[c] = lead[c]; });
  if (out.proximo_contato === '') out.proximo_contato = null;
  if (out.valor_estimado === '' || Number.isNaN(out.valor_estimado)) out.valor_estimado = null;
  return out;
}

export function leadVazio() {
  return {
    nome: '', categoria: 'Médicos', especialidade: '', area: '', registro: '', telefone: '', tipo_telefone: '',
    whatsapp: '', email: '', instagram: '', endereco: '', bairro: '', cidade: 'Muriaé', link_guia: '',
    origem: 'manual', etapa: 'novo', interesse: [], canal_site: '', canal_gmb: '', canal_doctoralia: '',
    canal_outras: '', canal_ads: '', proximo_contato: null, valor_estimado: null, observacoes: '',
  };
}

export function semAcento(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function digitos(s) {
  return String(s || '').replace(/\D/g, '');
}

// Celular: 9 dígitos começando em 9, ou o formato antigo de 8 dígitos começando em 6 a 9
export function tipoTelefone(tel) {
  const d = digitos(tel);
  if (!d) return 'Sem telefone';
  const local = d.length === 10 || d.length === 11 ? d.slice(2) : d.length > 11 ? d.slice(-9) : d;
  if ((local.length === 9 && local[0] === '9') || (local.length === 8 && '6789'.includes(local[0]))) return 'Celular';
  return 'Fixo';
}

// Aceita "@perfil", "perfil" ou o link inteiro do Instagram
export function linkInstagram(valor) {
  const t = String(valor || '').trim();
  if (!t) return '';
  if (/^https?:\/\//i.test(t)) return /instagram\.com/i.test(t) ? t : '';
  const perfil = t.replace(/^@/, '').replace(/^(www\.)?instagram\.com\//i, '').split(/[/?#\s]/)[0];
  return /^[\w.]+$/.test(perfil) ? 'https://www.instagram.com/' + perfil + '/' : '';
}

export function linkWhatsApp(lead) {
  const base = lead.whatsapp || (lead.tipo_telefone === 'Celular' ? lead.telefone : '');
  let d = digitos(base);
  if (!d) return '';
  if (d.length === 10 && '6789'.includes(d[2])) d = d.slice(0, 2) + '9' + d.slice(2);
  if (!d.startsWith('55')) d = '55' + d;
  return 'https://wa.me/' + d;
}

const AREAS = [
  [['drogaria', 'farmacia'], 'Farmácia'],
  [['hospital', 'upa'], 'Hospital / UPA'],
  [['odont', 'dent', 'endodont', 'implant', 'ortodont', 'protes', 'buco', 'orofacial', 'cranio-maxilo'], 'Odontologia'],
  [['neuropsic', 'psicol', 'psicolog', 'psc', 'terapeuta cognitiva', 'terapeuta integrativa', 'terapia complementar'], 'Psicologia e terapias'],
  [['psiquiat'], 'Psiquiatria'],
  [['fisioter', 'fonoaud', 'terapeuta ocupacional', 'nutricion'], 'Fisioterapia, fono e nutrição'],
  [['harmonizacao facial', 'estetica', 'emagrecimento'], 'Estética e emagrecimento'],
  [['analises', 'laborat', 'radiolog', 'imagem', 'medicina nuclear', 'patolog'], 'Diagnóstico e laboratório'],
  [['cardio'], 'Cardiologia'],
  [['angiolog', 'vascular'], 'Angiologia e vascular'],
  [['gineco', 'obstet'], 'Ginecologia e obstetrícia'],
  [['pediat', 'neonat', 'hematopediatra'], 'Pediatria'],
  [['oncolog', 'radioterap', 'cancer'], 'Oncologia'],
  [['ortoped', 'traumat', 'cirurgiao da mao'], 'Ortopedia'],
  [['neuro'], 'Neurologia e neurocirurgia'],
  [['dermat'], 'Dermatologia'],
  [['oftalm'], 'Oftalmologia'],
  [['otorrino'], 'Otorrinolaringologia'],
  [['urolog'], 'Urologia'],
  [['endocrin', 'endoclin', 'metabol', 'nutrolog'], 'Endocrinologia e nutrologia'],
  [['gastro', 'endoscop', 'coloproct', 'aparelho digestivo'], 'Gastroenterologia'],
  [['anestes'], 'Anestesiologia'],
  [['pneumo'], 'Pneumologia'],
  [['reumat'], 'Reumatologia'],
  [['nefrolog'], 'Nefrologia'],
  [['hemat'], 'Hematologia'],
  [['cirurg'], 'Cirurgia'],
  [['clinica medica', 'clinico', 'internista', 'familia', 'geriatr', 'medicina do trabalho', 'intensiv'], 'Clínica médica e família'],
];
export const NOMES_AREAS = [...AREAS.map((a) => a[1]), 'Clínica multiespecialidade', 'Outras especialidades'];

export function areaDe(especialidade, categoria) {
  const t = semAcento(especialidade);
  if (t) for (const [termos, nome] of AREAS) if (termos.some((x) => t.includes(x))) return nome;
  return categoria === 'Clínicas' ? 'Clínica multiespecialidade' : 'Outras especialidades';
}

// Junta o que foi marcado à mão com o que a varredura achou e calcula a oportunidade.
export function enriquecer(lead, varredura) {
  const canais = {};
  const origem = {};
  CANAIS.forEach(({ key }) => {
    const manual = lead['canal_' + key];
    const auto = varredura ? varredura[key] : '';
    if (manual === 'sim' || manual === 'nao') { canais[key] = manual; origem[key] = 'manual'; }
    else if (auto === 'sim' || auto === 'nao') { canais[key] = auto; origem[key] = 'auto'; }
    else { canais[key] = ''; origem[key] = ''; }
  });
  const nao = (k) => canais[k] === 'nao';
  const avaliacoes = varredura && varredura.avaliacoes != null ? Number(varredura.avaliacoes) : null;
  const poucas = canais.gmb === 'sim' && avaliacoes !== null && avaliacoes < 10;
  const fixo = lead.tipo_telefone === 'Fixo' && !lead.whatsapp;
  const oportunidade = (nao('site') ? 2 : 0) + (nao('gmb') ? 2 : 0) + (poucas ? 1 : 0)
    + (nao('doctoralia') ? 1 : 0) + (nao('ads') ? 1 : 0) + (fixo ? 1 : 0);
  const servicos = [];
  if (fixo) servicos.push('IA');
  if (nao('site')) servicos.push('Site');
  if (nao('gmb') || nao('ads') || poucas) servicos.push('Google');
  return {
    ...lead,
    ef: {
      canais, origem, oportunidade, servicos, poucas, fixo,
      verificado: CANAIS.some((c) => canais[c.key]),
      google: varredura ? {
        nota: varredura.nota != null ? Number(varredura.nota) : null, avaliacoes,
        maps_url: varredura.maps_url || '', site_url: varredura.site_url || '',
        confianca: varredura.confianca || '', nome_google: varredura.nome_google || '',
        consultado_em: varredura.consultado_em || '',
      } : null,
    },
  };
}

export function hojeISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function formatarData(iso) {
  if (!iso) return '';
  const [a, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

export function linkSeguro(url) {
  return /^https?:\/\//i.test(String(url || '')) ? url : '';
}

// Converte uma linha de profissionais.json (o guia) em lead
export function leadDoGuia(r) {
  return {
    ...leadVazio(),
    codigo: r.id, nome: r.nome, categoria: r.categoria, especialidade: r.especialidade === 'Não informada' ? '' : r.especialidade,
    area: r.area, registro: r.registro || '', telefone: r.telefone || '', tipo_telefone: r.tipo_telefone || tipoTelefone(r.telefone),
    endereco: r.endereco || '', bairro: r.bairro || '', link_guia: r.link_guia || '', origem: 'guia',
  };
}

// Converte uma linha de varredura.json no registro da tabela varreduras
export function varreduraDaLinha(r, leadId) {
  return {
    lead_id: leadId, gmb: r.gmb || '', site: r.site || '', doctoralia: r.doctoralia || '', outras: r.outras || '',
    confianca: r.confianca || '', nome_google: r.nome_google || '', endereco_google: r.endereco_google || '',
    telefone_google: r.telefone_google || '', nota: r.nota ?? null, avaliacoes: r.avaliacoes ?? null,
    maps_url: r.maps_url || '', site_url: r.site_url || '', status_negocio: r.status_negocio || '',
    busca: r.busca || '', consultado_em: r.consultado_em || new Date().toISOString(),
  };
}
