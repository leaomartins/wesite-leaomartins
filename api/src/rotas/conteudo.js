import { readFile } from 'node:fs/promises'
import { q } from '../lib/db.js'
import { exigirLogin } from '../lib/sessao.js'
import { registrar } from '../lib/atividade.js'
import { publicar, montarDados } from '../lib/publicar.js'
import { renderizar, extrairPadroes } from '../lib/render.js'

export default async function rotasConteudo (app) {
  app.addHook('preHandler', exigirLogin)

  app.get('/api/conteudo', async () => {
    const [blocos, ultima, template] = await Promise.all([
      q('SELECT chave, valor, atualizado_em FROM conteudo ORDER BY chave'),
      q('SELECT ts, md5, bytes, ok, erro FROM publicacao ORDER BY ts DESC LIMIT 1'),
      readFile(process.env.TEMPLATE, 'utf8'),
    ])
    return {
      blocos: Object.fromEntries(blocos.map((b) => [b.chave, b.valor])),
      padroes: extrairPadroes(template),
      ultima_publicacao: ultima[0] ?? null,
    }
  })

  app.put('/api/conteudo', async (req, res) => {
    const blocos = req.body?.blocos
    if (!blocos || typeof blocos !== 'object') {
      return res.code(400).send({ erro: 'envie { blocos: { chave: valor } }' })
    }
    for (const [chave, valor] of Object.entries(blocos)) {
      await q(
        `INSERT INTO conteudo (chave, valor, atualizado_por) VALUES ($1,$2,$3)
         ON CONFLICT (chave) DO UPDATE
           SET valor = $2, atualizado_em = now(), atualizado_por = $3`,
        [chave, JSON.stringify(valor), req.usuario.usuario_id],
      )
    }
    registrar(req, 'editou', 'conteudo', null, { chaves: Object.keys(blocos) })
    // Salvar nao publica: da para escrever hoje e publicar quando o texto estiver
    // pronto. O site so muda no POST /api/conteudo/publicar.
    return { ok: true, salvos: Object.keys(blocos).length }
  })

  // Preview: mesmo HTML que iria para o ar, devolvido em vez de gravado.
  app.get('/api/conteudo/preview', async (req, res) => {
    const template = await readFile(process.env.TEMPLATE, 'utf8')
    res.type('text/html; charset=utf-8')
    return renderizar(template, await montarDados())
  })

  app.post('/api/conteudo/publicar', async (req, res) => {
    try {
      const r = await publicar(req)
      registrar(req, 'publicou', 'site', null, { md5: r.md5, bytes: r.bytes })
      return r
    } catch (e) {
      req.log.error({ e: e.message }, 'falha ao publicar')
      return res.code(500).send({ erro: `Não foi possível publicar: ${e.message}` })
    }
  })

  app.get('/api/conteudo/publicacoes', async () =>
    q(`SELECT p.ts, p.md5, p.bytes, p.ok, p.erro, u.nome
         FROM publicacao p LEFT JOIN usuario u ON u.id = p.usuario_id
        ORDER BY p.ts DESC LIMIT 30`))
}
