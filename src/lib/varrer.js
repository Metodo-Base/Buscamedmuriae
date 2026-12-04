// Chama a função /api/varredura em lotes pequenos e grava cada resultado.
import { store } from './store.js';

const LOTE = 10;

async function pedir(leads) {
  const token = await store.tokenAcesso();
  const r = await fetch('/api/varredura', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify({ leads: leads.map(({ id, nome, categoria, especialidade, telefone, cidade }) => ({ id, nome, categoria, especialidade, telefone, cidade })) }),
  });
  let j = {};
  try { j = await r.json(); } catch { /* resposta sem JSON */ }
  if (!r.ok) {
    throw new Error(j.erro || (r.status === 404
      ? 'A função de varredura não foi encontrada. Ela só funciona no site publicado ou com npm run dev.'
      : `Erro ${r.status} na varredura.`));
  }
  return j.linhas || [];
}

const ESPERA_LIMITE = 60; // segundos: o limite do Google é por minuto
const MAX_ESPERAS_SEGUIDAS = 10;

// Espera contando os segundos; para antes se deveParar() ficar verdadeiro.
async function esperar(segundos, aoEsperar, deveParar) {
  for (let s = segundos; s > 0; s--) {
    if (deveParar?.()) break;
    aoEsperar?.(s);
    await new Promise((ok) => setTimeout(ok, 1000));
  }
  aoEsperar?.(0);
}

// aoGravar(linhasSalvas) é chamado depois de cada lote; deveParar() interrompe entre lotes.
// Quando o Google limita as consultas por minuto, espera e continua de onde parou.
export async function varrer(leads, { aoGravar, aoProgresso, aoEsperar, deveParar } = {}) {
  const resumo = { feitos: 0, achados: 0, erros: 0, total: leads.length };
  let fila = [...leads];
  let esperasSeguidas = 0;
  while (fila.length) {
    if (deveParar?.()) break;
    const lote = fila.slice(0, LOTE);
    const linhas = await pedir(lote);
    const resolvidas = linhas.filter((l) => !l.limite);
    const boas = resolvidas.filter((l) => !l.erro);
    if (boas.length) {
      const salvas = await store.salvarVarreduras(boas);
      aoGravar?.(salvas);
    }
    const prontos = new Set(resolvidas.map((l) => l.lead_id));
    const limitado = linhas.some((l) => l.limite);
    // Sem limite, quem não voltou na resposta conta como erro, para não repetir para sempre
    if (!limitado) lote.forEach((l) => { if (!prontos.has(l.id)) { prontos.add(l.id); resumo.erros += 1; } });
    fila = fila.filter((l) => !prontos.has(l.id));
    resumo.feitos = leads.length - fila.length;
    resumo.erros += resolvidas.length - boas.length;
    resumo.achados += boas.filter((l) => l.gmb === 'sim').length;
    aoProgresso?.({ ...resumo });

    if (limitado) {
      esperasSeguidas += 1;
      if (esperasSeguidas > MAX_ESPERAS_SEGUIDAS) {
        throw new Error('O Google continua limitando as consultas. Tente de novo mais tarde: quem já foi consultado está salvo.');
      }
      await esperar(ESPERA_LIMITE, aoEsperar, deveParar);
    } else {
      esperasSeguidas = 0;
    }
  }
  return resumo;
}
