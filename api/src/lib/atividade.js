import { q } from './db.js'

/**
 * Alimenta a tela de Logs/Atividades e o feed "Atividade recente" do dashboard.
 * Nunca deixa a acao principal falhar por causa do registro — o log e derivado.
 */
export function registrar (req, acao, entidade, entidadeId, detalhe = {}) {
  return q(
    `INSERT INTO log_atividade (usuario_id, acao, entidade, entidade_id, detalhe, ip)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [req?.usuario?.usuario_id ?? null, acao, entidade, entidadeId?.toString() ?? null, detalhe, req?.ip ?? null],
  ).catch((e) => console.error('[atividade]', e.message))
}
