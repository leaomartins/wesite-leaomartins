import { numero } from '../lib/api.js'

export function Cartao ({ titulo, sub, acao, children, className = '' }) {
  return (
    <section className={`cartao ${className}`}>
      {(titulo || acao) && (
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, marginBottom: 16 }}>
          <div>
            {titulo && <h3>{titulo}</h3>}
            {sub && <p className="sub" style={{ margin: 0 }}>{sub}</p>}
          </div>
          {acao}
        </header>
      )}
      {children}
    </section>
  )
}

/**
 * Ficha de numero. `comparacao` recebe o valor do periodo anterior e a ficha
 * calcula a variacao — mostrar "1.842" sozinho nao diz se e bom; "+18% sobre o
 * mês passado" diz.
 */
export function Ficha ({ rotulo, valor, nota, comparacao, formato = numero, sufixo = '' }) {
  let variacao = null
  if (comparacao != null && comparacao > 0 && valor != null) {
    const pct = Math.round(((valor - comparacao) / comparacao) * 100)
    // Seta verde apontando para cima em cima de "0%" diz que subiu quando nao
    // subiu. Empate tem nome proprio.
    variacao = pct === 0
      ? { texto: 'Estável em relação ao período anterior', classe: '' }
      : { texto: `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}% sobre o período anterior`, classe: pct > 0 ? 'sobe' : 'desce' }
  }
  return (
    <div className="ficha">
      <div className="rotulo">{rotulo}</div>
      <div className="valor">{valor == null ? '—' : `${formato(valor)}${sufixo}`}</div>
      {variacao
        ? <div className={`nota ${variacao.classe}`}>{variacao.texto}</div>
        : nota && <div className="nota">{nota}</div>}
    </div>
  )
}

export function Vazio ({ titulo, texto, acao }) {
  return (
    <div className="vazio">
      <strong>{titulo}</strong>
      {texto && <p style={{ margin: '0 0 14px' }}>{texto}</p>}
      {acao}
    </div>
  )
}

export function Aviso ({ tipo = 'erro', children }) {
  if (!children) return null
  return <div className={`aviso ${tipo}`} role={tipo === 'erro' ? 'alert' : 'status'}>{children}</div>
}

export function Campo ({ rotulo, dica, children, ...props }) {
  return (
    <div className="campo">
      {rotulo && <label htmlFor={props.id}>{rotulo}{dica && <span className="dica"> — {dica}</span>}</label>}
      {children ?? <input {...props} />}
    </div>
  )
}

export function Selo ({ tipo, children }) {
  return <span className={`selo ${tipo}`}>{children}</span>
}

export function Carregando ({ texto = 'Carregando…' }) {
  return <div className="carregando">{texto}</div>
}
