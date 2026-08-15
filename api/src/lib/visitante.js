import { createHash } from 'node:crypto'

/**
 * Identidade do visitante para o analytics.
 *
 * hash(sal + dia + ip + user-agent). O `dia` faz o identificador virar todo dia
 * as 00h: da para contar visitante unico do dia e nao da para seguir a mesma
 * pessoa ao longo da semana. Nao ha cookie, nao ha localStorage, e o IP cru
 * nunca chega ao banco.
 */
export function hashVisitante (ip, ua) {
  const dia = new Date().toISOString().slice(0, 10)
  return createHash('sha256')
    .update(`${process.env.SAL_VISITANTE}|${dia}|${ip}|${ua ?? ''}`)
    .digest('hex')
    .slice(0, 32)
}

/**
 * Leitura de User-Agent suficiente para "celular x computador, Chrome x Safari".
 * Nao vale trazer uma biblioteca de parsing para o que o painel mostra em 3 cards
 * — e a ordem dos testes importa: Edge se declara Chrome, Chrome se declara Safari.
 */
export function lerUA (ua = '') {
  const s = ua.toLowerCase()

  let dispositivo = 'computador'
  if (/ipad|tablet|playbook|silk/.test(s) || (/android/.test(s) && !/mobile/.test(s))) dispositivo = 'tablet'
  else if (/mobi|iphone|ipod|android.*mobile|windows phone/.test(s)) dispositivo = 'celular'

  let so = 'Outro'
  if (/windows nt/.test(s)) so = 'Windows'
  else if (/iphone|ipad|ipod/.test(s)) so = 'iOS'
  else if (/mac os x/.test(s)) so = 'macOS'
  else if (/android/.test(s)) so = 'Android'
  else if (/linux/.test(s)) so = 'Linux'

  let navegador = 'Outro'
  if (/edg\//.test(s)) navegador = 'Edge'
  else if (/opr\/|opera/.test(s)) navegador = 'Opera'
  else if (/firefox\//.test(s)) navegador = 'Firefox'
  else if (/samsungbrowser/.test(s)) navegador = 'Samsung'
  else if (/chrome\/|crios/.test(s)) navegador = 'Chrome'
  else if (/safari\//.test(s)) navegador = 'Safari'

  return { dispositivo, so, navegador }
}

const CONHECIDOS = [
  [/google\./, 'Google'],
  [/bing\./, 'Bing'],
  [/duckduckgo\./, 'DuckDuckGo'],
  [/(whatsapp|wa\.me|l\.wl\.co)/, 'WhatsApp'],
  [/instagram\./, 'Instagram'],
  [/(facebook\.|fb\.|l\.facebook)/, 'Facebook'],
  [/linkedin\./, 'LinkedIn'],
  [/(t\.co|twitter\.|x\.com)/, 'X'],
  [/youtube\.|youtu\.be/, 'YouTube'],
]

/** Classifica a origem do acesso a partir do referrer. */
export function lerOrigem (referrer, utm) {
  if (utm?.utm_source) return utm.utm_source
  if (!referrer) return 'direto'
  let host
  try { host = new URL(referrer).hostname.toLowerCase() } catch { return 'direto' }
  if (host.endsWith('leaomartins.com.br')) return 'interno'
  for (const [re, nome] of CONHECIDOS) if (re.test(host)) return nome
  return host.replace(/^www\./, '')
}
