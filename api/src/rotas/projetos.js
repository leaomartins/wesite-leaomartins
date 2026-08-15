import { q, um, transacao } from '../lib/db.js'
import { exigirLogin } from '../lib/sessao.js'
import { registrar } from '../lib/atividade.js'

// NFD separa "ã" em "a" + til; o range ̀-ͯ apaga os acentos soltos.
const slugificar = (s) => s
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)

const CAMPOS = ['titulo', 'cliente', 'capa_sub', 'categoria', 'resumo', 'problema',
  'solucao', 'resultado', 'tecnologias', 'link', 'capa_media_id', 'status',
  'destaque', 'ordem']

export default async function rotasProjetos (app) {
  app.addHook('preHandler', exigirLogin)

  app.get('/api/projetos', async () =>
    q(`SELECT p.*, m.arquivo AS capa
         FROM projeto p LEFT JOIN media m ON m.id = p.capa_media_id
        ORDER BY p.destaque DESC, p.ordem, p.id`))

  app.get('/api/projetos/:id', async (req, res) => {
    const p = await um('SELECT * FROM projeto WHERE id = $1', [req.params.id])
    return p ?? res.code(404).send({ erro: 'nao_encontrado' })
  })

  app.post('/api/projetos', async (req, res) => {
    const b = req.body ?? {}
    if (!b.titulo?.trim()) return res.code(400).send({ erro: 'O projeto precisa de um título.' })

    const base = slugificar(b.slug || b.titulo)
    // Slug repetido vira "peixuxo-2". Sem isso o INSERT estoura no UNIQUE e a
    // tela devolve erro de banco para quem so cadastrou dois projetos parecidos.
    const usados = await q('SELECT slug FROM projeto WHERE slug = $1 OR slug LIKE $2', [base, `${base}-%`])
    let slug = base
    for (let n = 2; usados.some((u) => u.slug === slug); n++) slug = `${base}-${n}`

    const ultimo = await um('SELECT coalesce(max(ordem), 0) + 1 AS proxima FROM projeto')

    const p = await um(
      `INSERT INTO projeto (slug, titulo, cliente, capa_sub, categoria, resumo, problema,
                            solucao, resultado, tecnologias, link, capa_media_id,
                            status, destaque, ordem)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,coalesce($13,'rascunho'),coalesce($14,false),$15)
       RETURNING *`,
      [slug, b.titulo.trim(), b.cliente ?? null, b.capa_sub ?? null, b.categoria ?? null,
        b.resumo ?? null, b.problema ?? null, b.solucao ?? null, b.resultado ?? null,
        b.tecnologias ?? [], b.link ?? null, b.capa_media_id ?? null,
        b.status ?? null, b.destaque ?? null, ultimo.proxima],
    )
    registrar(req, 'criou', 'projeto', p.id, { titulo: p.titulo })
    return p
  })

  app.patch('/api/projetos/:id', async (req, res) => {
    const b = req.body ?? {}
    const sets = []
    const params = [req.params.id]
    for (const campo of CAMPOS) {
      if (b[campo] === undefined) continue
      params.push(b[campo])
      sets.push(`${campo} = $${params.length}`)
    }
    if (!sets.length) return res.code(400).send({ erro: 'nada para atualizar' })

    const p = await um(
      `UPDATE projeto SET ${sets.join(', ')}, atualizado_em = now()
        WHERE id = $1 RETURNING *`, params)
    if (!p) return res.code(404).send({ erro: 'nao_encontrado' })
    registrar(req, 'editou', 'projeto', p.id, { titulo: p.titulo })
    return p
  })

  app.delete('/api/projetos/:id', async (req) => {
    await q('DELETE FROM projeto WHERE id = $1', [req.params.id])
    registrar(req, 'removeu', 'projeto', req.params.id)
    return { ok: true }
  })

  // Reordenar chega como a lista inteira de ids na ordem nova. Numa transacao
  // so, senao um erro no meio deixa a vitrine do site meio reordenada.
  app.put('/api/projetos/ordem', async (req, res) => {
    const ids = req.body?.ids
    if (!Array.isArray(ids)) return res.code(400).send({ erro: 'envie { ids: [...] }' })
    await transacao(async (cli) => {
      for (const [i, id] of ids.entries()) {
        await cli.query('UPDATE projeto SET ordem = $1 WHERE id = $2', [i + 1, id])
      }
    })
    registrar(req, 'editou', 'projeto', null, { acao: 'reordenou', total: ids.length })
    return { ok: true }
  })
}
