import { q, um } from '../lib/db.js'
import { exigirLogin } from '../lib/sessao.js'
import { registrar } from '../lib/atividade.js'

export default async function rotasConfig (app) {
  app.addHook('preHandler', exigirLogin)

  // ------------------------------------------------------------------- SEO

  app.get('/api/seo', async () => q('SELECT * FROM seo ORDER BY pagina'))

  // A pagina vem no corpo, e nao na rota: caminho como "/" ou "/blog/post" teria
  // de ser escapado no path e voltaria a morder na primeira barra.
  app.put('/api/seo', async (req) => {
    const b = req.body ?? {}
    const pagina = `/${b.pagina ?? ''}`.replace(/^\/+/, '/')
    const linha = await um(
      `INSERT INTO seo (pagina, titulo, descricao, og_titulo, og_descricao, og_imagem, palavras, noindex)
       VALUES ($1,$2,$3,$4,$5,$6,$7,coalesce($8,false))
       ON CONFLICT (pagina) DO UPDATE SET
         titulo = $2, descricao = $3, og_titulo = $4, og_descricao = $5,
         og_imagem = $6, palavras = $7, noindex = coalesce($8,false),
         atualizado_em = now()
       RETURNING *`,
      [pagina, b.titulo ?? null, b.descricao ?? null, b.og_titulo ?? null,
        b.og_descricao ?? null, b.og_imagem ?? null, b.palavras ?? [], b.noindex ?? null],
    )
    registrar(req, 'editou', 'seo', pagina)
    return linha
  })

  // Analise objetiva, sem nota inventada: comprimento de title e description
  // sao os dois limites que o Google realmente corta na SERP.
  app.get('/api/seo/analise', async () => {
    const paginas = await q('SELECT * FROM seo')
    return paginas.map((p) => {
      const avisos = []
      const t = p.titulo?.length ?? 0
      const d = p.descricao?.length ?? 0
      if (!t) avisos.push({ nivel: 'erro', texto: 'Sem título.' })
      else if (t > 60) avisos.push({ nivel: 'aviso', texto: `Título com ${t} caracteres; acima de 60 o Google corta.` })
      else if (t < 30) avisos.push({ nivel: 'aviso', texto: `Título com ${t} caracteres; abaixo de 30 desperdiça espaço.` })
      if (!d) avisos.push({ nivel: 'erro', texto: 'Sem meta description.' })
      else if (d > 160) avisos.push({ nivel: 'aviso', texto: `Descrição com ${d} caracteres; acima de 160 o Google corta.` })
      else if (d < 70) avisos.push({ nivel: 'aviso', texto: `Descrição com ${d} caracteres; cabe mais argumento.` })
      if (!p.og_imagem) avisos.push({ nivel: 'aviso', texto: 'Sem imagem de compartilhamento (Open Graph).' })
      if (p.noindex) avisos.push({ nivel: 'erro', texto: 'Marcada como noindex — fora da busca.' })
      return { pagina: p.pagina, titulo_len: t, descricao_len: d, avisos }
    })
  })

  // --------------------------------------------------------------- config

  app.get('/api/config', async () => {
    const linhas = await q('SELECT chave, valor FROM config')
    return Object.fromEntries(linhas.map(({ chave, valor }) => [chave, valor]))
  })

  app.put('/api/config', async (req, res) => {
    const entradas = req.body ?? {}
    if (typeof entradas !== 'object') return res.code(400).send({ erro: 'corpo invalido' })
    for (const [chave, valor] of Object.entries(entradas)) {
      await q(
        `INSERT INTO config (chave, valor) VALUES ($1,$2)
         ON CONFLICT (chave) DO UPDATE SET valor = $2, atualizado_em = now()`,
        [chave, JSON.stringify(valor)],
      )
    }
    registrar(req, 'editou', 'config', null, { chaves: Object.keys(entradas) })
    return { ok: true }
  })

  // ---------------------------------------------------------- ecossistema

  app.get('/api/ecossistema', async () => q('SELECT * FROM ecossistema ORDER BY ordem, id'))

  app.post('/api/ecossistema', async (req, res) => {
    const b = req.body ?? {}
    if (!b.nome || !b.url) return res.code(400).send({ erro: 'informe nome e url' })
    const linha = await um(
      `INSERT INTO ecossistema (nome, url, descricao, ordem)
       VALUES ($1,$2,$3,coalesce((SELECT max(ordem)+1 FROM ecossistema),1)) RETURNING *`,
      [b.nome, b.url, b.descricao ?? null],
    )
    registrar(req, 'criou', 'ecossistema', linha.id, { nome: linha.nome })
    return linha
  })

  app.delete('/api/ecossistema/:id', async (req) => {
    await q('DELETE FROM ecossistema WHERE id = $1', [req.params.id])
    registrar(req, 'removeu', 'ecossistema', req.params.id)
    return { ok: true }
  })

  // ------------------------------------------------------------------ log

  app.get('/api/atividades', async (req) => {
    const pagina = Math.max(0, Number.parseInt(req.query.pagina, 10) || 0)
    return q(
      `SELECT l.ts, l.acao, l.entidade, l.entidade_id, l.detalhe, l.ip::text, u.nome
         FROM log_atividade l LEFT JOIN usuario u ON u.id = l.usuario_id
        ORDER BY l.ts DESC LIMIT 50 OFFSET $1`,
      [pagina * 50],
    )
  })
}
