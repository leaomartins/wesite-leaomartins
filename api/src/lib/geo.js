import { q, um } from './db.js'

/**
 * Cidade/UF a partir do IP, consultado por prefixo /24 e guardado em geo_cache.
 *
 * Por que nao MaxMind local: a GeoLite2-City tem ~70 MB e o disco do servidor
 * esta em 89%. Por que por prefixo /24: um provedor entrega a cidade inteira na
 * mesma faixa, entao o /24 acerta na pratica, corta as consultas externas em
 * ordem de grandeza e joga fora o ultimo octeto — o pedaco que identifica a casa.
 *
 * O ip-api.com gratuito corta em 45 consultas/minuto por IP de origem. O balde
 * abaixo respeita esse teto; estourado, a linha entra sem cidade em vez de o
 * pageview inteiro se perder. Geolocalizacao e enfeite, contagem e o dado.
 */

const JANELA = 60_000
const TETO = 40
let usadas = 0
let janelaAte = 0

export function prefixoDe (ip) {
  if (!ip) return null
  const limpo = ip.replace(/^::ffff:/, '')
  if (limpo.includes(':')) return limpo.split(':').slice(0, 4).join(':') + '::/64'
  const o = limpo.split('.')
  return o.length === 4 ? `${o[0]}.${o[1]}.${o[2]}.0/24` : null
}

const PRIVADO = /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd)/i

export async function localizar (ip) {
  const vazio = { pais: null, uf: null, cidade: null }
  const prefixo = prefixoDe(ip)
  if (!prefixo || PRIVADO.test(ip)) return vazio

  const cache = await um('SELECT pais, uf, cidade FROM geo_cache WHERE prefixo = $1', [prefixo])
  if (cache) return cache

  const url = process.env.GEO_URL
  if (!url) return vazio

  const agora = Date.now()
  if (agora > janelaAte) { janelaAte = agora + JANELA; usadas = 0 }
  if (usadas >= TETO) return vazio
  usadas++

  try {
    const alvo = url.replace('{ip}', encodeURIComponent(ip.replace(/^::ffff:/, '')))
    const resp = await fetch(alvo, { signal: AbortSignal.timeout(2500) })
    if (!resp.ok) return vazio
    const j = await resp.json()
    if (j.status !== 'success') return vazio

    const achado = { pais: j.country ?? null, uf: j.regionName ?? null, cidade: j.city ?? null }
    await q(
      `INSERT INTO geo_cache (prefixo, pais, uf, cidade) VALUES ($1,$2,$3,$4)
       ON CONFLICT (prefixo) DO NOTHING`,
      [prefixo, achado.pais, achado.uf, achado.cidade],
    )
    return achado
  } catch {
    return vazio
  }
}
