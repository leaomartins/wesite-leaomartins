import { q, um } from '../lib/db.js'
import { exigirLogin } from '../lib/sessao.js'

export default async function rotasDashboard (app) {
  app.addHook('preHandler', exigirLogin)

  app.get('/api/dashboard', async () => {
    const [cards, serie, paginas, atividade, projetos, ecossistema] = await Promise.all([
      um(`
        SELECT
          (SELECT count(DISTINCT visitante) FROM pageview
            WHERE ts >= date_trunc('day', now()))                        AS visitantes_hoje,
          (SELECT count(DISTINCT visitante) FROM pageview
            WHERE ts >= date_trunc('month', now()))                      AS visitantes_mes,
          (SELECT count(DISTINCT visitante) FROM pageview
            WHERE ts >= date_trunc('month', now()) - interval '1 month'
              AND ts <  date_trunc('month', now()))                      AS visitantes_mes_anterior,
          (SELECT count(*) FROM lead)                                    AS contatos,
          (SELECT count(*) FROM lead WHERE status = 'novo')              AS contatos_novos,
          (SELECT count(*) FROM lead WHERE criado_em >= now() - interval '7 days')
                                                                         AS contatos_semana,
          (SELECT count(*) FROM projeto WHERE status = 'publicado')      AS projetos,
          (SELECT count(*) FROM projeto WHERE status = 'rascunho')       AS projetos_rascunho,
          (SELECT max(ts) FROM publicacao WHERE ok)                      AS publicado_em
      `),

      // generate_series garante os 30 pontos: dia sem visita precisa aparecer
      // como zero no grafico, senao a linha "pula" o buraco e mente na inclinação.
      q(`
        WITH dias AS (
          SELECT generate_series(date_trunc('day', now()) - interval '29 days',
                                 date_trunc('day', now()), interval '1 day') AS dia
        )
        SELECT to_char(d.dia, 'YYYY-MM-DD') AS dia,
               count(DISTINCT p.visitante)::int AS visitantes,
               count(p.id)::int                 AS visitas
          FROM dias d
          LEFT JOIN pageview p ON p.ts >= d.dia AND p.ts < d.dia + interval '1 day'
         GROUP BY d.dia ORDER BY d.dia
      `),

      q(`SELECT caminho, count(*)::int AS visitas, count(DISTINCT visitante)::int AS visitantes
           FROM pageview WHERE ts >= now() - interval '30 days'
          GROUP BY caminho ORDER BY visitas DESC LIMIT 8`),

      q(`SELECT ts, acao, entidade, entidade_id, detalhe FROM log_atividade
          ORDER BY ts DESC LIMIT 12`),

      q(`SELECT id, slug, titulo, status, destaque, atualizado_em
           FROM projeto ORDER BY destaque DESC, ordem, id LIMIT 6`),

      q('SELECT id, nome, url, ultimo_status, ultimo_check FROM ecossistema WHERE ativo ORDER BY ordem, id'),
    ])

    // Conversao = quem mandou algum sinal (formulario ou clique de WhatsApp)
    // sobre quem visitou, no mes. Contar sobre pageview inflaria: uma pessoa que
    // abre 4 paginas nao e 4 chances de conversao.
    const conv = await um(`
      SELECT
        (SELECT count(DISTINCT visitante) FROM pageview
          WHERE ts >= date_trunc('month', now()))::float AS visitantes,
        (SELECT count(DISTINCT visitante) FROM evento
          WHERE ts >= date_trunc('month', now())
            AND tipo IN ('form_envio','whatsapp_clique'))::float AS converteram
    `)

    return {
      cards: {
        ...cards,
        conversao: conv.visitantes > 0
          ? Number(((conv.converteram / conv.visitantes) * 100).toFixed(1))
          : null,
      },
      serie,
      paginas,
      atividade,
      projetos,
      ecossistema,
    }
  })

  // Checagem de status dos cards de "Meu ecossistema".
  app.post('/api/ecossistema/checar', async () => {
    const alvos = await q('SELECT id, url FROM ecossistema WHERE ativo')
    const resultados = await Promise.all(alvos.map(async ({ id, url }) => {
      let codigo = 0
      try {
        // HEAD primeiro; muitos servidores respondem 405 e ai vale tentar GET.
        let r = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(6000) })
        if (r.status === 405 || r.status === 501) {
          r = await fetch(url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(6000) })
        }
        codigo = r.status
      } catch { codigo = 0 }
      await q('UPDATE ecossistema SET ultimo_status = $1, ultimo_check = now() WHERE id = $2', [codigo, id])
      return { id, codigo }
    }))
    return { resultados }
  })
}
