import pg from 'pg'

// O Postgres 12 devolve bigint como string para nao perder precisao em JS. As
// contagens do painel cabem em Number com folga, entao os COUNT() voltam numero
// — sem isso todo card do dashboard vira "1.842" concatenado em vez de somado.
pg.types.setTypeParser(20, Number)   // int8
pg.types.setTypeParser(1700, Number) // numeric

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 8,
  idleTimeoutMillis: 30_000,
  // search_path no cliente, para nenhuma query precisar escrever "leao." na frente
  options: '-c search_path=leao,public',
})

pool.on('error', (err) => {
  console.error('[db] erro no pool ocioso:', err.message)
})

export async function q (texto, params = []) {
  const r = await pool.query(texto, params)
  return r.rows
}

export async function um (texto, params = []) {
  const r = await pool.query(texto, params)
  return r.rows[0] ?? null
}

export async function transacao (fn) {
  const cli = await pool.connect()
  try {
    await cli.query('BEGIN')
    const saida = await fn(cli)
    await cli.query('COMMIT')
    return saida
  } catch (e) {
    await cli.query('ROLLBACK')
    throw e
  } finally {
    cli.release()
  }
}
