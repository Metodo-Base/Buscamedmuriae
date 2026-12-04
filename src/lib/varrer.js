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

// aoGravar(linhasSalvas) é chamado depois de cada lote; deveParar() interrompe entre lotes.
export async function varrer(leads, { aoGravar, aoProgresso, deveParar } = {}) {
  const resumo = { feitos: 0, achados: 0, erros: 0, total: leads.length };
  for (let i = 0; i < leads.length; i += LOTE) {
    if (deveParar?.()) break;
    const linhas = await pedir(leads.slice(i, i + LOTE));
    const boas = linhas.filter((l) => !l.erro);
    resumo.erros += linhas.length - boas.length;
    if (boas.length) {
      const salvas = await store.salvarVarreduras(boas);
      aoGravar?.(salvas);
    }
    resumo.feitos += linhas.length;
    resumo.achados += boas.filter((l) => l.gmb === 'sim').length;
    aoProgresso?.({ ...resumo });
  }
  return resumo;
}
