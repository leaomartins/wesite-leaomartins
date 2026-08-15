import { q } from '../lib/db.js'
import { hashVisitante, lerUA, lerOrigem } from '../lib/visitante.js'
import { localizar } from '../lib/geo.js'

const BOT = /bot|crawler|spider|crawling|headless|curl|wget|python-requests|facebookexternalhit|slurp|monitor|uptime|pingdom|lighthouse|gtmetrix/i

const corta = (s, n) => (typeof s === 'string' ? s.slice(0, n) : null)

/** Só as chaves utm_*, e curtas — o resto do query string nao entra no banco. */
function limparUtm (obj) {
  const saida = {}
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
    if (obj?.[k]) saida[k] = corta(String(obj[k]), 120)
  }
  return saida
}

/**
 * Rotas publicas, chamadas pelo site estatico. Ficam fora do /api de proposito:
 * o nginx passa /c e /f para ca sem cookie de sessao envolvido, e o rate limit
 * aqui e por IP.
 */
export default async function rotasColeta (app) {
  // Beacon de pageview. Responde 204 sem corpo: e navigator.sendBeacon do outro
  // lado, ninguem le a resposta, e byte a menos importa quando dispara em toda
  // visita.
  app.post('/c', {
    config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
  }, async (req, res) => {
    res.code(204).send()

    const ua = req.headers['user-agent'] ?? ''
    if (BOT.test(ua)) return

    const b = req.body ?? {}
    const visitante = hashVisitante(req.ip, ua)
    const { dispositivo, so, navegador } = lerUA(ua)
    const utm = limparUtm(b.utm)

    try {
      if (b.tipo === 'evento') {
        await q(
          `INSERT INTO evento (tipo, alvo, caminho, visitante, meta)
           VALUES ($1,$2,$3,$4,$5)`,
          [corta(b.evento, 40) ?? 'desconhecido', corta(b.alvo, 80),
            corta(b.caminho, 300), visitante, b.meta ?? {}],
        )
        return
      }

      if (b.tipo === 'saida') {
        // duracao chega no unload; casa com o ultimo pageview do mesmo visitante
        await q(
          `UPDATE pageview SET duracao_s = $1
            WHERE id = (SELECT id FROM pageview
                         WHERE visitante = $2 AND caminho = $3
                         ORDER BY ts DESC LIMIT 1)`,
          [Math.min(Number(b.duracao_s) || 0, 3600), visitante, corta(b.caminho, 300)],
        )
        return
      }

      const geo = await localizar(req.ip)
      await q(
        `INSERT INTO pageview (caminho, referrer, origem, utm, dispositivo, so,
                               navegador, pais, uf, cidade, visitante)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [corta(b.caminho, 300) ?? '/', corta(b.referrer, 500),
          lerOrigem(b.referrer, utm), utm, dispositivo, so, navegador,
          geo.pais, geo.uf, geo.cidade, visitante],
      )
    } catch (e) {
      req.log.error({ e: e.message }, 'falha ao gravar coleta')
    }
  })

  // Formulario de contato do site.
  app.post('/f/lead', {
    config: { rateLimit: { max: 5, timeWindow: '10 minutes' } },
  }, async (req, res) => {
    const b = req.body ?? {}

    // Campo isca: fica escondido por CSS, humano nunca preenche. Responde 200
    // para o bot achar que passou e nao tentar outra rota.
    if (b.site) return { ok: true }

    const nome = corta(b.nome?.trim(), 120)
    const contato = corta(b.whatsapp?.trim(), 40)
    if (!nome || !contato) {
      return res.code(400).send({ erro: 'Preencha seu nome e um WhatsApp para contato.' })
    }

    const lead = await q(
      `INSERT INTO lead (nome, email, whatsapp, empresa, mensagem, origem, pagina, referrer, utm)
       VALUES ($1,$2,$3,$4,$5,'formulario',$6,$7,$8) RETURNING id`,
      [nome, corta(b.email?.trim(), 160), contato, corta(b.empresa?.trim(), 120),
        corta(b.mensagem?.trim(), 2000), corta(b.pagina, 300),
        corta(b.referrer, 500), limparUtm(b.utm)],
    )

    await q(
      `INSERT INTO evento (tipo, alvo, caminho, visitante, meta)
       VALUES ('form_envio', 'contato', $1, $2, $3)`,
      [corta(b.pagina, 300), hashVisitante(req.ip, req.headers['user-agent'] ?? ''),
        { lead_id: lead[0].id }],
    ).catch(() => {})

    return { ok: true, id: lead[0].id }
  })
}
