import { q, um } from '../lib/db.js'
import { conferirSenha, gerarHash } from '../lib/senha.js'
import { COOKIE, abrirSessao, revogarSessao, revogarTodas, opcoesCookie, exigirLogin } from '../lib/sessao.js'
import { registrar } from '../lib/atividade.js'

export default async function rotasAuth (app) {
  // Cinco tentativas por minuto por IP. O painel tem um unico usuario: qualquer
  // volume acima disso e forca bruta, nao alguem errando a senha.
  app.post('/api/auth/login', {
    config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
  }, async (req, res) => {
    const { email, senha } = req.body ?? {}
    const anotar = (sucesso, motivo) => q(
      'INSERT INTO tentativa_login (email, sucesso, motivo, ip, user_agent) VALUES ($1,$2,$3,$4,$5)',
      [email ?? null, sucesso, motivo ?? null, req.ip, req.headers['user-agent']?.slice(0, 400) ?? null],
    ).catch(() => {})

    if (!email || !senha) {
      await anotar(false, 'campos_vazios')
      return res.code(400).send({ erro: 'informe e-mail e senha' })
    }

    const usuario = await um(
      'SELECT id, nome, email, senha_hash, ativo FROM usuario WHERE lower(email) = lower($1)',
      [email],
    )

    // Mesma mensagem para usuario inexistente e senha errada: a diferenca diria
    // ao atacante quais e-mails existem.
    const ok = usuario?.ativo && await conferirSenha(senha, usuario.senha_hash)
    if (!ok) {
      await anotar(false, usuario ? 'senha_invalida' : 'usuario_inexistente')
      return res.code(401).send({ erro: 'E-mail ou senha incorretos.' })
    }

    const { token } = await abrirSessao(usuario.id, req.ip, req.headers['user-agent'])
    await q('UPDATE usuario SET ultimo_login_em = now() WHERE id = $1', [usuario.id])
    await anotar(true, null)
    req.usuario = { usuario_id: usuario.id }
    registrar(req, 'entrou', 'sessao', usuario.id)

    res.setCookie(COOKIE, token, opcoesCookie())
    return { usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email } }
  })

  app.post('/api/auth/logout', async (req, res) => {
    const token = req.cookies?.[COOKIE]
    if (token) await revogarSessao(token)
    res.clearCookie(COOKIE, { path: '/' })
    return { ok: true }
  })

  app.get('/api/auth/eu', { preHandler: exigirLogin }, async (req) => ({
    usuario: { id: req.usuario.usuario_id, nome: req.usuario.nome, email: req.usuario.email },
  }))

  // ------------------------------------------------------------- seguranca

  app.get('/api/seguranca', { preHandler: exigirLogin }, async (req) => {
    const [sessoes, tentativas] = await Promise.all([
      q(`SELECT id, ip::text, user_agent, criada_em, vista_em, expira_em
           FROM sessao
          WHERE usuario_id = $1 AND revogada_em IS NULL AND expira_em > now()
          ORDER BY vista_em DESC`, [req.usuario.usuario_id]),
      q(`SELECT ts, email, sucesso, motivo, ip::text, user_agent
           FROM tentativa_login ORDER BY ts DESC LIMIT 50`),
    ])
    return { sessoes, tentativas }
  })

  app.delete('/api/seguranca/sessoes/:id', { preHandler: exigirLogin }, async (req) => {
    await q('UPDATE sessao SET revogada_em = now() WHERE id = $1 AND usuario_id = $2',
      [req.params.id, req.usuario.usuario_id])
    registrar(req, 'removeu', 'sessao', req.params.id)
    return { ok: true }
  })

  app.post('/api/seguranca/senha', { preHandler: exigirLogin }, async (req, res) => {
    const { atual, nova } = req.body ?? {}
    if (!nova || nova.length < 12) {
      return res.code(400).send({ erro: 'A nova senha precisa de pelo menos 12 caracteres.' })
    }
    const u = await um('SELECT senha_hash FROM usuario WHERE id = $1', [req.usuario.usuario_id])
    if (!await conferirSenha(atual ?? '', u.senha_hash)) {
      return res.code(401).send({ erro: 'Senha atual incorreta.' })
    }
    await q('UPDATE usuario SET senha_hash = $1 WHERE id = $2',
      [await gerarHash(nova), req.usuario.usuario_id])
    // Trocar a senha derruba as outras sessoes; a atual segue de pe.
    await revogarTodas(req.usuario.usuario_id, req.cookies?.[COOKIE])
    registrar(req, 'editou', 'senha', req.usuario.usuario_id)
    return { ok: true }
  })
}
