import { q, um } from '../lib/db.js'
import { exigirLogin } from '../lib/sessao.js'

// Periodo sempre vira numero de dias validado. Interpolar texto do usuario num
// interval do Postgres seria injecao — interval nao aceita parametro direto, e
// por isso o valor entra como inteiro em `now() - ($1 || ' days')::interval`.
const dias = (v) => {
  const n = Number.parseInt(v, 10)
  return Number.isFinite(n) && n > 0 && n <= 730 ? n : 30
}

export default async function rotasAnalytics (app) {
  app.addHook('preHandler', exigirLogin)

  app.get('/api/analytics', async (req) => {
    const d = dias(req.query.dias)
    const intervalo = `${d} days`

    const [resumo, serie, paginas, origens, dispositivos, cidades, navegadores, eventos] =
      await Promise.all([
        um(`SELECT count(*)::int AS visitas,
                   count(DISTINCT visitante)::int AS visitantes,
                   round(avg(NULLIF(duracao_s,0)))::int AS duracao_media
              FROM pageview WHERE ts >= now() - $1::interval`, [intervalo]),

        q(`WITH dias AS (
             SELECT generate_series(date_trunc('day', now()) - ($1::int - 1) * interval '1 day',
                                    date_trunc('day', now()), interval '1 day') AS dia)
           SELECT to_char(d.dia,'YYYY-MM-DD') AS dia,
                  count(DISTINCT p.visitante)::int AS visitantes,
                  count(p.id)::int AS visitas
             FROM dias d LEFT JOIN pageview p
               ON p.ts >= d.dia AND p.ts < d.dia + interval '1 day'
            GROUP BY d.dia ORDER BY d.dia`, [d]),

        q(`SELECT caminho, count(*)::int AS visitas,
                  count(DISTINCT visitante)::int AS visitantes,
                  round(avg(NULLIF(duracao_s,0)))::int AS duracao_media
             FROM pageview WHERE ts >= now() - $1::interval
            GROUP BY caminho ORDER BY visitas DESC LIMIT 20`, [intervalo]),

        q(`SELECT coalesce(origem,'direto') AS origem,
                  count(DISTINCT visitante)::int AS visitantes
             FROM pageview WHERE ts >= now() - $1::interval
            GROUP BY 1 ORDER BY 2 DESC LIMIT 12`, [intervalo]),

        q(`SELECT coalesce(dispositivo,'desconhecido') AS dispositivo,
                  count(DISTINCT visitante)::int AS visitantes
             FROM pageview WHERE ts >= now() - $1::interval
            GROUP BY 1 ORDER BY 2 DESC`, [intervalo]),

        q(`SELECT cidade, uf, count(DISTINCT visitante)::int AS visitantes
             FROM pageview
            WHERE ts >= now() - $1::interval AND cidade IS NOT NULL
            GROUP BY 1,2 ORDER BY 3 DESC LIMIT 15`, [intervalo]),

        q(`SELECT coalesce(navegador,'Outro') AS navegador,
                  count(DISTINCT visitante)::int AS visitantes
             FROM pageview WHERE ts >= now() - $1::interval
            GROUP BY 1 ORDER BY 2 DESC LIMIT 8`, [intervalo]),

        q(`SELECT tipo, coalesce(alvo,'—') AS alvo, count(*)::int AS total
             FROM evento WHERE ts >= now() - $1::interval
            GROUP BY 1,2 ORDER BY 3 DESC LIMIT 20`, [intervalo]),
      ])

    return { dias: d, resumo, serie, paginas, origens, dispositivos, cidades, navegadores, eventos }
  })
}
