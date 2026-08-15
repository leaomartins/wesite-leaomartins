import { q, um } from '../lib/db.js'
import { exigirLogin } from '../lib/sessao.js'
import { registrar } from '../lib/atividade.js'

const STATUS = ['novo', 'em_conversa', 'proposta', 'fechado', 'perdido']

export default async function rotasLeads (app) {
  app.addHook('preHandler', exigirLogin)

  app.get('/api/leads', async (req) => {
    const { status, busca } = req.query
    const filtros = []
    const params = []

    if (status && STATUS.includes(status)) {
      params.push(status)
      filtros.push(`status = $${params.length}`)
    }
    if (busca) {
      params.push(`%${busca}%`)
      filtros.push(`(nome ILIKE $${params.length} OR email ILIKE $${params.length}
                     OR whatsapp ILIKE $${params.length} OR empresa ILIKE $${params.length})`)
    }
    const onde = filtros.length ? `WHERE ${filtros.join(' AND ')}` : ''

    const [itens, contagem] = await Promise.all([
      q(`SELECT * FROM lead ${onde} ORDER BY criado_em DESC LIMIT 200`, params),
      q('SELECT status, count(*)::int AS total FROM lead GROUP BY status'),
    ])

    const porStatus = Object.fromEntries(STATUS.map((s) => [s, 0]))
    for (const { status: s, total } of contagem) porStatus[s] = total

    return { itens, porStatus }
  })

  app.get('/api/leads/:id', async (req, res) => {
    const lead = await um('SELECT * FROM lead WHERE id = $1', [req.params.id])
    if (!lead) return res.code(404).send({ erro: 'nao_encontrado' })
    lead.notas = await q(
      'SELECT id, texto, criado_em FROM lead_nota WHERE lead_id = $1 ORDER BY criado_em',
      [req.params.id],
    )
    return lead
  })

  app.patch('/api/leads/:id', async (req, res) => {
    const { status, nome, email, whatsapp, empresa, mensagem } = req.body ?? {}
    if (status && !STATUS.includes(status)) {
      return res.code(400).send({ erro: 'status invalido' })
    }
    const lead = await um(
      `UPDATE lead SET
         status   = coalesce($2, status),
         nome     = coalesce($3, nome),
         email    = coalesce($4, email),
         whatsapp = coalesce($5, whatsapp),
         empresa  = coalesce($6, empresa),
         mensagem = coalesce($7, mensagem),
         atualizado_em = now()
       WHERE id = $1 RETURNING *`,
      [req.params.id, status ?? null, nome ?? null, email ?? null,
        whatsapp ?? null, empresa ?? null, mensagem ?? null],
    )
    if (!lead) return res.code(404).send({ erro: 'nao_encontrado' })
    registrar(req, 'editou', 'lead', lead.id, status ? { status } : {})
    return lead
  })

  app.post('/api/leads', async (req) => {
    const b = req.body ?? {}
    const lead = await um(
      `INSERT INTO lead (nome, email, whatsapp, empresa, mensagem, origem, status)
       VALUES ($1,$2,$3,$4,$5,'manual',coalesce($6,'novo')) RETURNING *`,
      [b.nome ?? null, b.email ?? null, b.whatsapp ?? null,
        b.empresa ?? null, b.mensagem ?? null, b.status ?? null],
    )
    registrar(req, 'criou', 'lead', lead.id)
    return lead
  })

  app.post('/api/leads/:id/notas', async (req, res) => {
    const texto = req.body?.texto?.trim()
    if (!texto) return res.code(400).send({ erro: 'nota vazia' })
    const nota = await um(
      'INSERT INTO lead_nota (lead_id, texto, usuario_id) VALUES ($1,$2,$3) RETURNING *',
      [req.params.id, texto, req.usuario.usuario_id],
    )
    registrar(req, 'criou', 'lead_nota', nota.id, { lead_id: Number(req.params.id) })
    return nota
  })

  app.delete('/api/leads/:id', async (req) => {
    await q('DELETE FROM lead WHERE id = $1', [req.params.id])
    registrar(req, 'removeu', 'lead', req.params.id)
    return { ok: true }
  })
}
