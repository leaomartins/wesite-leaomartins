import { useMemo, useState, useId } from 'react'
import { numero } from '../lib/api.js'

/* Geometria em coordenadas de viewBox: o SVG escala junto com a coluna sem
   recalcular nada em JS. A altura entra no proprio viewBox e o elemento fica com
   height:auto — fixar a altura no CSS com preserveAspectRatio padrao encaixotaria
   o desenho no meio da caixa e sobraria faixa vazia em cima e embaixo. */
const L = 900
const M = { topo: 14, dir: 12, baixo: 26, esq: 44 }
const dentroX = L - M.esq - M.dir

/** Topo do eixo arredondado para cima, para a linha nao encostar no teto. */
function tetoDe (maximo) {
  if (maximo <= 4) return 4
  const grandeza = 10 ** Math.floor(Math.log10(maximo))
  return Math.ceil(maximo / (grandeza / 2)) * (grandeza / 2)
}

const diaCurto = (iso) => {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

/**
 * Série temporal. Uma serie desenha area preenchida; duas desenham linha, porque
 * duas areas empilhadas mentem sobre o valor da de cima e duas areas sobrepostas
 * viram sopa. Sempre com legenda quando ha duas, e sempre com a tabela embaixo —
 * quem precisa do numero exato nao deveria ter que passar o mouse.
 */
export function GraficoSerie ({ dados, series, rotuloX = diaCurto, altura = 260 }) {
  const id = useId()
  const [ativo, setAtivo] = useState(null)
  const A = altura
  const dentroY = A - M.topo - M.baixo

  const { pontos, teto, temDado } = useMemo(() => {
    const maximo = Math.max(0, ...dados.flatMap((d) => series.map((s) => d[s.chave] ?? 0)))
    const teto = tetoDe(maximo)
    const passo = dados.length > 1 ? dentroX / (dados.length - 1) : 0
    return {
      teto,
      temDado: maximo > 0,
      pontos: dados.map((d, i) => ({
        d,
        x: M.esq + i * passo,
        y: Object.fromEntries(series.map((s) =>
          [s.chave, M.topo + dentroY - ((d[s.chave] ?? 0) / teto) * dentroY])),
      })),
    }
  }, [dados, series, dentroY])

  const caminho = (chave) => pontos.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y[chave]}`).join(' ')
  const area = (chave) =>
    `${caminho(chave)} L${pontos.at(-1).x} ${M.topo + dentroY} L${pontos[0].x} ${M.topo + dentroY} Z`

  const marcasY = [0, 0.25, 0.5, 0.75, 1].map((f) => ({
    v: Math.round(teto * f),
    y: M.topo + dentroY - f * dentroY,
  }))

  // Rotulo de X a cada N pontos: 30 datas lado a lado colidem.
  const saltoX = Math.max(1, Math.ceil(dados.length / 8))
  const umaSerie = series.length === 1

  function aoMover (e) {
    const caixa = e.currentTarget.getBoundingClientRect()
    const frac = (e.clientX - caixa.left) / caixa.width
    const i = Math.round(((frac * L) - M.esq) / (dentroX / Math.max(1, dados.length - 1)))
    setAtivo(i >= 0 && i < dados.length ? i : null)
  }

  const p = ativo != null ? pontos[ativo] : null

  return (
    <div className="viz">
      {series.length > 1 && (
        <div className="legenda">
          {series.map((s) => (
            <span key={s.chave}>
              <i style={{ background: s.cor }} />{s.rotulo}
            </span>
          ))}
        </div>
      )}

      <svg
        viewBox={`0 0 ${L} ${A}`}
        role="img" aria-label={`Série de ${series.map((s) => s.rotulo).join(' e ')}`}
        onMouseMove={aoMover} onMouseLeave={() => setAtivo(null)}
      >
        <defs>
          <linearGradient id={`g-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={series[0].cor} stopOpacity=".28" />
            <stop offset="100%" stopColor={series[0].cor} stopOpacity="0" />
          </linearGradient>
        </defs>

        {marcasY.map(({ v, y }) => (
          <g key={v + '-' + y}>
            <line className="grade-linha" x1={M.esq} y1={y} x2={L - M.dir} y2={y} />
            <text className="eixo" x={M.esq - 9} y={y + 4} textAnchor="end">{numero(v)}</text>
          </g>
        ))}

        {pontos.map((pt, i) => i % saltoX === 0 && (
          <text key={pt.d.dia} className="eixo" x={pt.x} y={A - 6} textAnchor="middle">
            {rotuloX(pt.d.dia)}
          </text>
        ))}

        {umaSerie && temDado && <path d={area(series[0].chave)} fill={`url(#g-${id})`} />}

        {series.map((s) => (
          <path
            key={s.chave} d={caminho(s.chave)} fill="none" stroke={s.cor}
            strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"
          />
        ))}

        {p && (
          <g>
            <line className="grade-linha" x1={p.x} y1={M.topo} x2={p.x} y2={M.topo + dentroY} />
            {series.map((s) => (
              // anel da cor da superficie separa o ponto da linha por baixo
              <circle
                key={s.chave} cx={p.x} cy={p.y[s.chave]} r="4.5"
                fill={s.cor} stroke="var(--superficie)" strokeWidth="2"
              />
            ))}
          </g>
        )}
      </svg>

      {p && (
        <div
          className="dica-viz"
          style={{
            left: `${(p.x / L) * 100}%`,
            top: 0,
            transform: p.x > L * 0.6 ? 'translateX(calc(-100% - 14px))' : 'translateX(14px)',
          }}
        >
          <div className="dia">{new Date(`${p.d.dia}T12:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })}</div>
          {series.map((s) => (
            <div className="linha" key={s.chave}>
              <span><i style={{ background: s.cor, width: 9, height: 9, borderRadius: 2, display: 'inline-block', marginRight: 6 }} />{s.rotulo}</span>
              <b>{numero(p.d[s.chave] ?? 0)}</b>
            </div>
          ))}
        </div>
      )}

      {!temDado && (
        // Centralizado por cima do desenho vazio, em vez de empurrado por uma
        // margem negativa que depende da altura em pixels.
        <p style={{
          position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
          color: 'var(--fraco)', fontSize: '.9rem', margin: 0, pointerEvents: 'none',
        }}>
          Sem acessos registrados neste período.
        </p>
      )}

      <details style={{ marginTop: 14 }}>
        <summary style={{ cursor: 'pointer', color: 'var(--fraco)', fontSize: '.85rem' }}>
          Ver como tabela
        </summary>
        <table className="tabela" style={{ marginTop: 10 }}>
          <thead>
            <tr>
              <th>Dia</th>
              {series.map((s) => <th key={s.chave} className="num">{s.rotulo}</th>)}
            </tr>
          </thead>
          <tbody>
            {dados.map((d) => (
              <tr key={d.dia}>
                <td>{rotuloX(d.dia)}</td>
                {series.map((s) => <td key={s.chave} className="num">{numero(d[s.chave] ?? 0)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}

/**
 * Ranking (paginas, origens, cidades). Barra de uma cor so: a posicao ja carrega
 * a comparacao, e pintar cada linha de uma cor sugeriria categorias que sao
 * series distintas — nao sao, e a mesma medida em recortes diferentes.
 */
export function Ranking ({ itens, rotulo, valor, sufixo = '' }) {
  if (!itens?.length) {
    return <p style={{ color: 'var(--fraco)', fontSize: '.9rem', margin: 0 }}>Sem dados no período.</p>
  }
  const teto = Math.max(...itens.map(valor))
  return (
    <div className="ranking">
      {itens.map((item, i) => (
        <div className="item" key={i}>
          <span className="rot" title={rotulo(item)}>{rotulo(item)}</span>
          <span className="val">{numero(valor(item))}{sufixo}</span>
          <span className="trilho">
            <span className="preenche" style={{ width: `${teto ? (valor(item) / teto) * 100 : 0}%` }} />
          </span>
        </div>
      ))}
    </div>
  )
}
