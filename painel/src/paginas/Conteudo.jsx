import { useEffect, useState } from 'react'
import { api, data } from '../lib/api.js'
import { Cartao, Carregando, Aviso, Campo } from '../componentes/ui.jsx'
import { Topo } from '../componentes/Layout.jsx'
import { SECOES } from './campos.js'

export function Conteudo () {
  const [estado, setEstado] = useState(null)
  const [rascunho, setRascunho] = useState({})
  const [erro, setErro] = useState(null)
  const [ok, setOk] = useState(null)
  const [ocupado, setOcupado] = useState(false)

  const carregar = () => api.get('/api/conteudo').then((d) => {
    setEstado(d)
    setRascunho(d.blocos)
  }).catch((e) => setErro(e.message))

  useEffect(() => { carregar() }, [])

  // Comparar com o que veio do servidor evita mandar bloco intocado e evita
  // marcar "salvo" quando nada mudou.
  const alterados = estado
    ? Object.keys(rascunho).filter((k) => rascunho[k] !== estado.blocos[k])
    : []

  async function salvar () {
    setErro(null); setOk(null); setOcupado(true)
    try {
      const blocos = Object.fromEntries(alterados.map((k) => [k, rascunho[k]]))
      await api.put('/api/conteudo', { blocos })
      await carregar()
      setOk('Alterações salvas. Elas só vão para o ar quando você publicar.')
    } catch (e) { setErro(e.message) } finally { setOcupado(false) }
  }

  async function publicar () {
    if (alterados.length && !confirm('Há alterações não salvas. Publicar assim mesmo, sem elas?')) return
    setErro(null); setOk(null); setOcupado(true)
    try {
      const r = await api.post('/api/conteudo/publicar')
      await carregar()
      setOk(`Site publicado — ${(r.bytes / 1024).toFixed(1)} KB no ar.`)
    } catch (e) { setErro(e.message) } finally { setOcupado(false) }
  }

  if (!estado) return <Carregando />

  const pub = estado.ultima_publicacao

  return (
    <>
      <Topo
        titulo="Conteúdo do site"
        sub="Os textos da página. Salvar guarda o rascunho; publicar troca o site no ar."
      >
        <a className="btn btn-fantasma btn-mini" href="/api/conteudo/preview" target="_blank" rel="noopener">
          Ver prévia
        </a>
        <button className="btn btn-fantasma btn-mini" onClick={salvar}
          disabled={ocupado || alterados.length === 0}>
          {alterados.length ? `Salvar (${alterados.length})` : 'Salvar'}
        </button>
        <button className="btn btn-primario btn-mini" onClick={publicar} disabled={ocupado}>
          Publicar site
        </button>
      </Topo>

      <Aviso tipo="erro">{erro}</Aviso>
      <Aviso tipo="ok">{ok}</Aviso>

      <p style={{ color: 'var(--fraco)', fontSize: '.85rem', marginTop: 0 }}>
        {pub?.ok
          ? `Última publicação em ${data(pub.ts, true)} · ${(pub.bytes / 1024).toFixed(1)} KB · md5 ${pub.md5?.slice(0, 8)}`
          : 'O site ainda não foi publicado por este painel — está no ar o arquivo enviado manualmente.'}
      </p>

      {SECOES.map((secao) => (
        <Cartao key={secao.id} titulo={secao.titulo} sub={secao.descricao}
          className="" >
          {secao.campos.map(({ chave, rotulo, dica, linhas }) => {
            const valor = rascunho[chave] ?? ''
            const padrao = estado.padroes[chave]
            const mudou = valor !== (estado.blocos[chave] ?? '')
            const props = {
              value: valor,
              placeholder: padrao,
              onChange: (e) => setRascunho({ ...rascunho, [chave]: e.target.value }),
              style: mudou ? { borderColor: 'var(--acento)' } : undefined,
            }
            return (
              <Campo key={chave} rotulo={rotulo}
                dica={dica ?? (valor ? undefined : 'usando o texto padrão do site')}>
                {linhas > 1
                  ? <textarea {...props} rows={linhas} style={{ ...props.style, minHeight: linhas * 34 }} />
                  : <input {...props} />}
              </Campo>
            )
          })}
        </Cartao>
      ))}

      <div style={{ height: 16 }} />
      <Cartao titulo="Como isso funciona" className="">
        <p style={{ fontSize: '.89rem', margin: 0, color: 'var(--fraco)' }}>
          O site continua sendo um arquivo HTML estático. O painel guarda apenas os textos
          e, ao publicar, gera o <code>index.html</code> a partir do template e o troca no
          servidor de uma vez só. Campo em branco significa "usar o texto que já está no
          template" — apagar aqui não apaga nada do site.
        </p>
      </Cartao>
    </>
  )
}
