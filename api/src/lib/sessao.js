import { randomBytes, createHash } from 'node:crypto'
import { q, um } from './db.js'

export const COOKIE = 'leao_sessao'
const DIAS = 14

const hashDe = (token) => createHash('sha256').update(token).digest('hex')

export async function abrirSessao (usuarioId, ip, userAgent) {
  const token = randomBytes(32).toString('base64url')
  const expira = new Date(Date.now() + DIAS * 86400_000)
  await q(
    `INSERT INTO sessao (usuario_id, token_hash, ip, user_agent, expira_em)
     VALUES ($1,$2,$3,$4,$5)`,
    [usuarioId, hashDe(token), ip, userAgent?.slice(0, 400) ?? null, expira],
  )
  return { token, expira }
}

export async function lerSessao (token) {
  if (!token) return null
  const linha = await um(
    `SELECT s.id, s.usuario_id, u.nome, u.email
       FROM sessao s JOIN usuario u ON u.id = s.usuario_id
      WHERE s.token_hash = $1
        AND s.revogada_em IS NULL
        AND s.expira_em > now()
        AND u.ativo`,
    [hashDe(token)],
  )
  if (linha) {
    // vista_em alimenta a lista de sessoes ativas da tela de Seguranca
    q('UPDATE sessao SET vista_em = now() WHERE id = $1', [linha.id]).catch(() => {})
  }
  return linha
}

export const revogarSessao = (token) =>
  q('UPDATE sessao SET revogada_em = now() WHERE token_hash = $1', [hashDe(token)])

export const revogarTodas = (usuarioId, exceto) =>
  q(
    `UPDATE sessao SET revogada_em = now()
      WHERE usuario_id = $1 AND revogada_em IS NULL
        AND ($2::text IS NULL OR token_hash <> $2)`,
    [usuarioId, exceto ? hashDe(exceto) : null],
  )

export function opcoesCookie () {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: DIAS * 86400,
  }
}

/**
 * Hook de autenticacao. Aplicado nas rotas /api/*, nunca nas publicas de coleta.
 */
export async function exigirLogin (req, res) {
  const sessao = await lerSessao(req.cookies?.[COOKIE])
  if (!sessao) return res.code(401).send({ erro: 'nao_autenticado' })
  req.usuario = sessao
}
