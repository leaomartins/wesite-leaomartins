/**
 * Cliente HTTP do painel.
 *
 * credentials:'include' em toda chamada: a sessao vive num cookie httpOnly, que
 * o fetch so manda se pedirem. Sem isso, tudo depois do login volta 401.
 */
async function pedir (metodo, caminho, corpo) {
  const resp = await fetch(caminho, {
    method: metodo,
    credentials: 'include',
    headers: corpo ? { 'content-type': 'application/json' } : undefined,
    body: corpo ? JSON.stringify(corpo) : undefined,
  })

  if (resp.status === 204) return null

  const tipo = resp.headers.get('content-type') ?? ''
  const dados = tipo.includes('json') ? await resp.json() : await resp.text()

  if (!resp.ok) {
    const erro = new Error(dados?.erro ?? `Erro ${resp.status}`)
    erro.status = resp.status
    throw erro
  }
  return dados
}

export const api = {
  get: (c) => pedir('GET', c),
  post: (c, b) => pedir('POST', c, b),
  put: (c, b) => pedir('PUT', c, b),
  patch: (c, b) => pedir('PATCH', c, b),
  del: (c) => pedir('DELETE', c),
}

// ------------------------------------------------------------- formatacao

const NUM = new Intl.NumberFormat('pt-BR')
export const numero = (n) => (n == null ? '—' : NUM.format(n))

export const porcento = (n) =>
  n == null ? '—' : `${NUM.format(n)}%`

export const data = (iso, comHora = false) => {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    ...(comHora ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

/** "há 3 horas" — o feed de atividade fica ilegivel com timestamp completo. */
export function relativo (iso) {
  if (!iso) return '—'
  const seg = Math.round((Date.now() - new Date(iso)) / 1000)
  const fmt = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })
  if (seg < 60) return fmt.format(-seg, 'second')
  if (seg < 3600) return fmt.format(-Math.round(seg / 60), 'minute')
  if (seg < 86400) return fmt.format(-Math.round(seg / 3600), 'hour')
  if (seg < 604800) return fmt.format(-Math.round(seg / 86400), 'day')
  // passou de uma semana: a data exata informa mais que "há 12 dias"
  return data(iso)
}

export const duracao = (s) => {
  if (!s) return '—'
  const m = Math.floor(s / 60)
  return m ? `${m}min ${s % 60}s` : `${s}s`
}
