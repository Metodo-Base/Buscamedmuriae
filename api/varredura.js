// Função do servidor (Vercel): consulta o Google para alguns leads e devolve o resultado.
// A chave fica na variável GOOGLE_PLACES_API_KEY da Vercel (tipo Secreto, sem VITE_).
// Só responde a quem está logado no Supabase do app.
import { createClient } from '@supabase/supabase-js';
import { buscarNoGoogle, ErroGoogle } from '../src/lib/google.js';

const MAX_POR_PEDIDO = 10;

async function usuarioLogado(req) {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const anon = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) {
    // Sem Supabase só vale no computador (npm run dev); publicado, a função ficaria aberta a qualquer um.
    return process.env.VERCEL ? { erro: 'Supabase não configurado: varredura bloqueada.', status: 500 } : { ok: true };
  }
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return { erro: 'Faça login para usar a varredura.', status: 401 };
  const sb = createClient(url, anon, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data?.user) return { erro: 'Sessão expirada. Entre de novo.', status: 401 };
  return { ok: true };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST.' });
  const chave = process.env.GOOGLE_PLACES_API_KEY;
  if (!chave) return res.status(500).json({ erro: 'A variável GOOGLE_PLACES_API_KEY não está configurada na Vercel.' });

  const acesso = await usuarioLogado(req);
  if (!acesso.ok) return res.status(acesso.status).json({ erro: acesso.erro });

  const corpo = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const leads = (Array.isArray(corpo.leads) ? corpo.leads : [])
    .filter((l) => l && l.id && l.nome)
    .slice(0, MAX_POR_PEDIDO)
    .map(({ id, nome, categoria, especialidade, telefone, cidade }) => ({ id, nome, categoria, especialidade, telefone, cidade }));

  try {
    // Uma de cada vez: o Google limita as consultas por minuto
    const linhas = [];
    for (const l of leads) {
      const linha = await buscarNoGoogle(chave, l);
      linhas.push(linha);
      if (linha.limite) break; // bateu no limite: o navegador espera e manda o resto depois
    }
    return res.status(200).json({ linhas });
  } catch (e) {
    const status = e instanceof ErroGoogle ? e.status : 500;
    const motivo = status === 400 || status === 401 || status === 403
      ? 'O Google recusou a chave. Confira se a Places API (New) está ativada e se a chave está restrita a ela.'
      : 'Falha ao consultar o Google.';
    return res.status(502).json({ erro: `${motivo} (${e.message})` });
  }
}
