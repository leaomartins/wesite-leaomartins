// Cria ou redefine o usuario do painel.
//   npm run criar-usuario -- leao@linksti.com.br "Leão Martins"
// A senha e pedida no terminal, sem eco, e nunca entra no histórico do shell.

import { createInterface } from 'node:readline/promises'
import { q, um, pool } from '../lib/db.js'
import { gerarHash } from '../lib/senha.js'

const [email, nome] = process.argv.slice(2)
if (!email) {
  console.error('uso: npm run criar-usuario -- <email> "<nome>"')
  process.exit(1)
}

async function pedirSenha (rotulo) {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true })
  // Silencia o eco: o output vira um sorvedouro enquanto a senha e digitada.
  const escrever = rl.output.write.bind(rl.output)
  rl.output.write = () => true
  process.stdout.write(rotulo)
  const senha = await rl.question('')
  rl.output.write = escrever
  process.stdout.write('\n')
  rl.close()
  return senha
}

const senha = await pedirSenha('Senha (mínimo 12 caracteres): ')
if (senha.length < 12) {
  console.error('Senha curta demais.')
  process.exit(1)
}
const confirma = await pedirSenha('Confirme a senha: ')
if (senha !== confirma) {
  console.error('As senhas não conferem.')
  process.exit(1)
}

const hash = await gerarHash(senha)
const existente = await um('SELECT id FROM usuario WHERE lower(email) = lower($1)', [email])

if (existente) {
  await q('UPDATE usuario SET senha_hash = $1, ativo = true WHERE id = $2', [hash, existente.id])
  // Redefinir senha derruba tudo que estava logado — e o caso de uso de "perdi
  // o acesso" ou "esqueci o notebook em algum lugar".
  await q('UPDATE sessao SET revogada_em = now() WHERE usuario_id = $1 AND revogada_em IS NULL', [existente.id])
  console.log(`Senha redefinida para ${email}. Sessões anteriores encerradas.`)
} else {
  await q('INSERT INTO usuario (email, nome, senha_hash) VALUES ($1,$2,$3)',
    [email, nome ?? email, hash])
  console.log(`Usuário ${email} criado.`)
}

await pool.end()
