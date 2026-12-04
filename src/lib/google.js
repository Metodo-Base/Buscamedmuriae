// Busca de um lead no Google Places (Text Search New) e leitura do resultado.
// Usado pela função do servidor (api/varredura.js): a chave do Google nunca vai para o navegador.
// É a mesma regra do script varredura/varredura_google.py.

const URL_PLACES = 'https://places.googleapis.com/v1/places:searchText';
const CAMPOS = ['id', 'displayName', 'formattedAddress', 'nationalPhoneNumber', 'websiteUri',
  'rating', 'userRatingCount', 'googleMapsUri', 'businessStatus'].map((c) => 'places.' + c).join(',');
const MURIAE = { latitude: -21.1306, longitude: -42.3664 };
const INSTITUICOES = new Set(['Clínicas', 'Farmácias', 'Hospitais']);
const OUTRAS = ['instagram.com', 'facebook.com', 'linktr.ee', 'wa.me', 'whatsapp.com', 'bit.ly',
  'boaconsulta.com', 'iclinic', 'linkedin.com', 'youtube.com', 'tiktok.com', 'google.com', 'business.site'];
const PARADAS = new Set(['dr', 'dra', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'a', 'o', 'muriae', 'mg', 'ltda', 'me']);

const semAcento = (s) => String(s || '').normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase(); // eslint-disable-line no-control-regex
const palavras = (s) => new Set((semAcento(s).match(/[a-z0-9]+/g) || []).filter((p) => p.length > 1 && !PARADAS.has(p)));
const digitos = (s) => String(s || '').replace(/\D/g, '');

export function textoBusca(lead) {
  const esp = (lead.especialidade || '').trim();
  const cidade = (lead.cidade || 'Muriaé').trim();
  if (INSTITUICOES.has(lead.categoria) || !esp || esp === 'Não informada') return `${lead.nome} ${cidade} MG`;
  return `${lead.nome} ${esp} ${cidade} MG`;
}

export class ErroGoogle extends Error {
  constructor(status, detalhe) {
    super(`Google respondeu ${status}: ${detalhe}`);
    this.status = status;
  }
}

async function consultar(chave, texto) {
  const r = await fetch(URL_PLACES, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': chave, 'X-Goog-FieldMask': CAMPOS },
    body: JSON.stringify({
      textQuery: texto, languageCode: 'pt-BR', regionCode: 'BR', pageSize: 5,
      locationBias: { circle: { center: MURIAE, radius: 20000.0 } },
    }),
  });
  if (!r.ok) throw new ErroGoogle(r.status, (await r.text()).slice(0, 300));
  return r.json();
}

// Diz o quanto um resultado do Google parece ser este lead: alta, media ou baixa.
function avaliar(lead, lugar) {
  const nomeG = lugar.displayName?.text || '';
  const endG = lugar.formattedAddress || '';
  const telP = digitos(lead.telefone).slice(-8);
  const telG = digitos(lugar.nationalPhoneNumber).slice(-8);
  const alvo = palavras(lead.nome);
  const deles = palavras(nomeG);
  const cobertura = alvo.size ? [...alvo].filter((p) => deles.has(p)).length / alvo.size : 0;
  const emMuriae = semAcento(endG).includes('muria');
  let nivel = 'baixa';
  if (telP.length === 8 && telP === telG) nivel = 'alta';
  else if (emMuriae && cobertura >= 0.99) nivel = 'alta';
  else if (emMuriae && cobertura >= 0.5) nivel = 'media';
  return { nivel, cobertura };
}

function classificarSite(url) {
  const u = semAcento(url);
  if (!u) return {};
  if (u.includes('doctoralia')) return { doctoralia: 'sim' };
  if (OUTRAS.some((x) => u.includes(x))) return { outras: 'sim' };
  return { site: 'sim' };
}

// Linha no formato da tabela varreduras
export function montarLinha(lead, resposta, busca, quando) {
  const linha = {
    lead_id: lead.id, gmb: 'nao', site: '', doctoralia: '', outras: '', confianca: '', nome_google: '',
    endereco_google: '', telefone_google: '', nota: null, avaliacoes: null, maps_url: '', site_url: '',
    status_negocio: '', busca, consultado_em: quando,
  };
  const ordem = { alta: 0, media: 1, baixa: 2 };
  const candidatos = (resposta.places || []).map((lugar) => ({ lugar, ...avaliar(lead, lugar) }))
    .sort((a, b) => ordem[a.nivel] - ordem[b.nivel] || b.cobertura - a.cobertura);
  if (!candidatos.length) return { ...linha, confianca: 'nao encontrado' };
  const { lugar, nivel } = candidatos[0];
  linha.confianca = nivel;
  if (nivel === 'baixa') return linha;
  const url = lugar.websiteUri || '';
  Object.assign(linha, {
    gmb: 'sim',
    nome_google: lugar.displayName?.text || '',
    endereco_google: lugar.formattedAddress || '',
    telefone_google: lugar.nationalPhoneNumber || '',
    nota: lugar.rating ?? null,
    avaliacoes: lugar.userRatingCount ?? 0,
    maps_url: lugar.googleMapsUri || '',
    site_url: url,
    status_negocio: lugar.businessStatus || '',
  }, classificarSite(url));
  if (!linha.site) linha.site = 'nao'; // perfil achado sem site próprio cadastrado
  return linha;
}

// Busca um lead. Erro de chave (400, 401, 403) é lançado; limite por minuto (429) volta como
// { lead_id, limite: true } para tentar de novo; os outros voltam como { lead_id, erro }.
export async function buscarNoGoogle(chave, lead) {
  const busca = textoBusca(lead);
  try {
    const resposta = await consultar(chave, busca);
    return montarLinha(lead, resposta, busca, new Date().toISOString());
  } catch (e) {
    if (e instanceof ErroGoogle && e.status === 429) return { lead_id: lead.id, limite: true, erro: 'limite por minuto' };
    if (e instanceof ErroGoogle && [400, 401, 403].includes(e.status)) throw e;
    return { lead_id: lead.id, erro: e.message || String(e) };
  }
}
