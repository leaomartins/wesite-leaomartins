import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'

import rotasAuth from './rotas/auth.js'
import rotasColeta from './rotas/coleta.js'
import rotasDashboard from './rotas/dashboard.js'
import rotasAnalytics from './rotas/analytics.js'
import rotasLeads from './rotas/leads.js'
import rotasProjetos from './rotas/projetos.js'
import rotasConteudo from './rotas/conteudo.js'
import rotasConfig from './rotas/config.js'

for (const chave of ['DATABASE_URL', 'SAL_VISITANTE', 'DOCROOT', 'TEMPLATE']) {
  if (!process.env[chave]) {
    console.error(`[config] falta ${chave} no .env — veja api/.env.example`)
    process.exit(1)
  }
}

const app = Fastify({
  // trustProxy: o nginx e quem fala com a internet. Sem isso req.ip seria sempre
  // 127.0.0.1 e o rate limit valeria para o servidor inteiro, nao por visitante.
  trustProxy: true,
  bodyLimit: 1_048_576,
  logger: {
    level: process.env.LOG_LEVEL ?? 'info',
    // Disco em 89%: log de acesso do painel nao vale um byte a mais.
    redact: ['req.headers.cookie', 'req.headers.authorization'],
  },
})

await app.register(cookie)
await app.register(rateLimit, { global: false, max: 300, timeWindow: '1 minute' })

await app.register(cors, {
  origin: [process.env.ORIGEM_SITE, process.env.ORIGEM_PAINEL].filter(Boolean),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
})

app.get('/saude', async () => ({ ok: true, ts: new Date().toISOString() }))

await app.register(rotasColeta)      // publicas: /c e /f/lead
await app.register(rotasAuth)
await app.register(rotasDashboard)
await app.register(rotasAnalytics)
await app.register(rotasLeads)
await app.register(rotasProjetos)
await app.register(rotasConteudo)
await app.register(rotasConfig)

// Erro nao tratado nunca vaza stack para o navegador.
app.setErrorHandler((erro, req, res) => {
  req.log.error(erro)
  const status = erro.statusCode ?? 500
  res.code(status).send({
    erro: status < 500 ? erro.message : 'Erro interno. Confira o log do painel.',
  })
})

const porta = Number(process.env.PORTA ?? 4010)
const host = process.env.HOST ?? '127.0.0.1'

try {
  await app.listen({ port: porta, host })
} catch (e) {
  app.log.error(e)
  process.exit(1)
}

for (const sinal of ['SIGTERM', 'SIGINT']) {
  process.on(sinal, async () => {
    await app.close()
    process.exit(0)
  })
}
