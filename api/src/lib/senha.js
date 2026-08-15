import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derivar = promisify(scrypt)

// scrypt do proprio Node em vez de argon2/bcrypt: as duas alternativas sao
// modulos nativos, e compilar addon num Ubuntu 20.04 com disco em 89% e o tipo
// de problema que aparece na hora do deploy. scrypt e memory-hard e basta aqui.
const N = 16384, r = 8, p = 1, TAM = 64

export async function gerarHash (senha) {
  const sal = randomBytes(16)
  const chave = await derivar(senha.normalize('NFKC'), sal, TAM, { N, r, p })
  return `scrypt$${N}$${r}$${p}$${sal.toString('base64')}$${chave.toString('base64')}`
}

export async function conferirSenha (senha, guardado) {
  try {
    const [algo, n, rr, pp, sal, esperado] = guardado.split('$')
    if (algo !== 'scrypt') return false
    const alvo = Buffer.from(esperado, 'base64')
    const chave = await derivar(
      senha.normalize('NFKC'),
      Buffer.from(sal, 'base64'),
      alvo.length,
      { N: Number(n), r: Number(rr), p: Number(pp) },
    )
    // timingSafeEqual joga se os tamanhos diferem — daí a checagem antes.
    return chave.length === alvo.length && timingSafeEqual(chave, alvo)
  } catch {
    return false
  }
}
