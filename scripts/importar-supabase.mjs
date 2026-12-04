// Envia os 690 cadastros do guia (e a varredura, se houver) para o Supabase.
// Uso (PowerShell, na pasta prospeccao):
//   $env:SUPABASE_URL = "https://SEU-PROJETO.supabase.co"
//   $env:SUPABASE_SERVICE_ROLE_KEY = "chave service_role (Project Settings > API)"
//   node scripts/importar-supabase.mjs
// A chave service_role ignora as regras de acesso: use só na sua máquina, nunca no app.
import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { leadDoGuia, limparLead, varreduraDaLinha } from '../src/lib/regras.js';

const url = process.env.SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !chave) {
  console.error('Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY antes de rodar.');
  process.exit(1);
}
const sb = createClient(url, chave, { auth: { persistSession: false } });

const lerLinhas = async (arq) => {
  try {
    const j = JSON.parse(await readFile(new URL(arq, import.meta.url), 'utf8'));
    return Array.isArray(j) ? j : j.rows || [];
  } catch {
    return [];
  }
};

const guia = await lerLinhas('../public/dados/profissionais.json');
const leads = guia.map((r) => {
  const { id, created_at, updated_at, ...campos } = limparLead(leadDoGuia(r)); // eslint-disable-line no-unused-vars
  return campos;
});
for (let i = 0; i < leads.length; i += 500) {
  const { error } = await sb.from('leads').upsert(leads.slice(i, i + 500), { onConflict: 'codigo', ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}
console.log(`Leads do guia enviados: ${leads.length} (os que já existiam foram mantidos).`);

const varredura = await lerLinhas('../public/dados/varredura.json');
if (varredura.length) {
  const ids = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await sb.from('leads').select('id,codigo').range(de, de + 999);
    if (error) throw new Error(error.message);
    ids.push(...data);
    if (data.length < 1000) break;
  }
  const porCodigo = new Map(ids.map((l) => [l.codigo, l.id]));
  const linhas = varredura.filter((r) => porCodigo.has(r.id)).map((r) => varreduraDaLinha(r, porCodigo.get(r.id)));
  for (let i = 0; i < linhas.length; i += 500) {
    const { error } = await sb.from('varreduras').insert(linhas.slice(i, i + 500));
    if (error) throw new Error(error.message);
  }
  console.log(`Varreduras enviadas: ${linhas.length}.`);
} else {
  console.log('Nenhuma varredura em public/dados/varredura.json (rode o script de varredura antes).');
}
