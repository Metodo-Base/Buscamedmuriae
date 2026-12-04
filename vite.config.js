import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// No computador (npm run dev), responde /api/varredura como a Vercel faria.
// A chave vem de GOOGLE_PLACES_API_KEY no .env ou de varredura/chave_google.txt.
function apiLocal() {
  return {
    name: 'api-local',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      for (const k of ['GOOGLE_PLACES_API_KEY', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY']) {
        if (env[k] && !process.env[k]) process.env[k] = env[k]
      }
      if (!process.env.GOOGLE_PLACES_API_KEY) {
        try { process.env.GOOGLE_PLACES_API_KEY = readFileSync('varredura/chave_google.txt', 'utf8').trim() } catch { /* sem chave */ }
      }
      server.middlewares.use('/api/varredura', async (req, res) => {
        let texto = ''
        for await (const parte of req) texto += parte
        const { default: handler } = await server.ssrLoadModule('/api/varredura.js')
        const resposta = {
          status(c) { res.statusCode = c; return resposta },
          json(o) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); return resposta },
        }
        try {
          await handler({ method: req.method, headers: req.headers, body: texto ? JSON.parse(texto) : {} }, resposta)
        } catch (e) {
          resposta.status(500).json({ erro: e.message })
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), apiLocal()],
})
