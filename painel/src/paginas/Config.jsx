import { useEffect, useState } from 'react'
import { api, relativo } from '../lib/api.js'
import { Cartao, Carregando, Aviso, Campo, Vazio } from '../componentes/ui.jsx'
import { Topo } from '../componentes/Layout.jsx'

const PERFIL = [
  ['nome', 'Nome público'],
  ['whatsapp', 'WhatsApp'],
  ['email', 'E-mail de contato'],
  ['cidade', 'Cidade / estado'],
  ['instagram', 'Instagram'],
  ['linkedin', 'LinkedIn'],
  ['github', 'GitHub'],
]

export function Config () {
  const [config, setConfig] = useState(null)
  const [sistemas, setSistemas] = useState([])
  const [novo, setNovo] = useState({ nome: '', url: '', descricao: '' })
  const [erro, setErro] = useState(null)
  const [ok, setOk] = useState(null)

  async function carregar () {
    try {
      const [c, e] = await Promise.all([api.get('/api/config'), api.get('/api/ecossistema')])
      setConfig(c); setSistemas(e)
    } catch (ex) { setErro(ex.message) }
  }

  useEffect(() => { carregar() }, [])

  async function salvarPerfil (e) {
    e.preventDefault()
    setErro(null); setOk(null)
    try { await api.put('/api/config', config); setOk('Configurações salvas.') }
    catch (ex) { setErro(ex.message) }
  }

  async function adicionar (e) {
    e.preventDefault()
    setErro(null)
    try {
      await api.post('/api/ecossistema', novo)
      setNovo({ nome: '', url: '', descricao: '' })
      carregar()
    } catch (ex) { setErro(ex.message) }
  }

  async function checar () {
    setOk('Verificando…')
    try { await api.post('/api/ecossistema/checar'); await carregar(); setOk('Status atualizado.') }
    catch (ex) { setErro(ex.message) }
  }

  if (!config) return <Carregando />

  return (
    <>
      <Topo titulo="Configurações" sub="Seus dados e os atalhos do seu ecossistema." />

      <Aviso tipo="erro">{erro}</Aviso>
      <Aviso tipo="ok">{ok}</Aviso>

      <form onSubmit={salvarPerfil}>
        <Cartao
          titulo="Seus dados"
          sub="Usados pelo painel. Os links do site ainda vivem no template — veja a nota no fim da página."
          className=""
        >
          <div className="grade grade-2">
            {PERFIL.map(([chave, rotulo]) => (
              <Campo key={chave} rotulo={rotulo}>
                <input value={config[chave] ?? ''}
                  onChange={(e) => setConfig({ ...config, [chave]: e.target.value })} />
              </Campo>
            ))}
          </div>
          <button className="btn btn-primario">Salvar</button>
        </Cartao>
      </form>

      <div style={{ height: 16 }} />

      <Cartao
        titulo="Meu ecossistema"
        sub="Atalhos para seus outros sistemas, com verificação de status"
        acao={sistemas.length > 0 &&
          <button className="btn btn-fantasma btn-mini" onClick={checar}>Verificar agora</button>}
        className=""
      >
        {sistemas.length === 0
          ? <Vazio titulo="Nenhum sistema cadastrado"
              texto="Adicione abaixo para os cartões aparecerem na Visão geral." />
          : <table className="tabela" style={{ marginBottom: 18 }}>
              <thead>
                <tr><th>Sistema</th><th>Endereço</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {sistemas.map((s) => {
                  const online = s.ultimo_status >= 200 && s.ultimo_status < 400
                  return (
                    <tr key={s.id}>
                      <td style={{ color: 'var(--titulo)', fontWeight: 600 }}>{s.nome}</td>
                      <td><a href={s.url} target="_blank" rel="noopener noreferrer">{s.url}</a></td>
                      <td>
                        {s.ultimo_check
                          ? <span style={{ color: online ? 'var(--bom)' : 'var(--grave)' }}>
                              {online ? `Online (${s.ultimo_status})` : `Fora do ar (${s.ultimo_status || 'sem resposta'})`}
                              <span style={{ color: 'var(--fraco)' }}> · {relativo(s.ultimo_check)}</span>
                            </span>
                          : <span style={{ color: 'var(--fraco)' }}>Nunca verificado</span>}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="btn btn-perigo btn-mini"
                          onClick={async () => {
                            if (!confirm(`Remover ${s.nome}?`)) return
                            await api.del(`/api/ecossistema/${s.id}`)
                            carregar()
                          }}>Remover</button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>}

        <form onSubmit={adicionar}>
          <div className="grade grade-3">
            <Campo rotulo="Nome">
              <input required value={novo.nome}
                onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
            </Campo>
            <Campo rotulo="Endereço">
              <input required type="url" placeholder="https://" value={novo.url}
                onChange={(e) => setNovo({ ...novo, url: e.target.value })} />
            </Campo>
            <Campo rotulo="Descrição" dica="opcional">
              <input value={novo.descricao}
                onChange={(e) => setNovo({ ...novo, descricao: e.target.value })} />
            </Campo>
          </div>
          <button className="btn btn-fantasma">Adicionar sistema</button>
        </form>
      </Cartao>

      <div style={{ height: 16 }} />

      <Cartao titulo="O que ainda não é editável por aqui" className="">
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: '.89rem', color: 'var(--fraco)', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <li>Os links de WhatsApp e o telefone do site continuam escritos no <code>index.html</code>.</li>
          <li>Os seis cartões de serviço, os quatro passos do processo, a lista de clientes e as perguntas do FAQ também.</li>
          <li>Cada um vira editável ao ganhar um <code>data-cms</code> no template e uma entrada em <code>painel/src/paginas/campos.js</code>.</li>
        </ul>
      </Cartao>
    </>
  )
}
