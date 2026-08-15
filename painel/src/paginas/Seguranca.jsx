import { useEffect, useState } from 'react'
import { api, data, relativo } from '../lib/api.js'
import { Cartao, Carregando, Aviso, Campo } from '../componentes/ui.jsx'
import { Topo } from '../componentes/Layout.jsx'

/** "Chrome no Windows" lê melhor que 180 caracteres de User-Agent. */
function dispositivo (ua = '') {
  const s = ua.toLowerCase()
  const nav = /edg\//.test(s) ? 'Edge'
    : /firefox/.test(s) ? 'Firefox'
      : /chrome|crios/.test(s) ? 'Chrome'
        : /safari/.test(s) ? 'Safari' : 'Navegador'
  const so = /iphone|ipad/.test(s) ? 'iPhone/iPad'
    : /android/.test(s) ? 'Android'
      : /mac os/.test(s) ? 'Mac'
        : /windows/.test(s) ? 'Windows'
          : /linux/.test(s) ? 'Linux' : 'sistema desconhecido'
  return `${nav} no ${so}`
}

export function Seguranca () {
  const [dados, setDados] = useState(null)
  const [senha, setSenha] = useState({ atual: '', nova: '', confirma: '' })
  const [erro, setErro] = useState(null)
  const [ok, setOk] = useState(null)

  const carregar = () => api.get('/api/seguranca').then(setDados).catch((e) => setErro(e.message))
  useEffect(() => { carregar() }, [])

  async function trocarSenha (e) {
    e.preventDefault()
    setErro(null); setOk(null)
    if (senha.nova !== senha.confirma) return setErro('A confirmação não confere com a nova senha.')
    try {
      await api.post('/api/seguranca/senha', { atual: senha.atual, nova: senha.nova })
      setSenha({ atual: '', nova: '', confirma: '' })
      setOk('Senha trocada. As outras sessões foram encerradas; esta continua ativa.')
      carregar()
    } catch (ex) { setErro(ex.message) }
  }

  if (!dados) return <Carregando />

  return (
    <>
      <Topo titulo="Segurança" sub="Onde seu painel está aberto e quem tentou entrar." />

      <Aviso tipo="erro">{erro}</Aviso>
      <Aviso tipo="ok">{ok}</Aviso>

      <Cartao titulo="Sessões ativas" sub="Encerrar uma sessão desconecta aquele dispositivo na hora" className="">
        <table className="tabela">
          <thead>
            <tr><th>Dispositivo</th><th>IP</th><th>Aberta em</th><th>Última atividade</th><th /></tr>
          </thead>
          <tbody>
            {dados.sessoes.map((s) => (
              <tr key={s.id}>
                <td style={{ color: 'var(--titulo)' }}>{dispositivo(s.user_agent)}</td>
                <td style={{ color: 'var(--fraco)' }}>{s.ip}</td>
                <td style={{ color: 'var(--fraco)' }}>{data(s.criada_em, true)}</td>
                <td style={{ color: 'var(--fraco)' }}>{relativo(s.vista_em)}</td>
                <td style={{ textAlign: 'right' }}>
                  <button className="btn btn-perigo btn-mini"
                    onClick={async () => {
                      await api.del(`/api/seguranca/sessoes/${s.id}`)
                      carregar()
                    }}>Encerrar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Cartao>

      <div style={{ height: 16 }} />

      <div className="grade grade-2">
        <Cartao titulo="Trocar senha" className="">
          <form onSubmit={trocarSenha}>
            <Campo rotulo="Senha atual">
              <input type="password" autoComplete="current-password" required
                value={senha.atual} onChange={(e) => setSenha({ ...senha, atual: e.target.value })} />
            </Campo>
            <Campo rotulo="Nova senha" dica="mínimo de 12 caracteres">
              <input type="password" autoComplete="new-password" required minLength={12}
                value={senha.nova} onChange={(e) => setSenha({ ...senha, nova: e.target.value })} />
            </Campo>
            <Campo rotulo="Confirme a nova senha">
              <input type="password" autoComplete="new-password" required
                value={senha.confirma} onChange={(e) => setSenha({ ...senha, confirma: e.target.value })} />
            </Campo>
            <button className="btn btn-primario">Trocar senha</button>
          </form>
        </Cartao>

        <Cartao titulo="Tentativas de acesso" sub="As 50 mais recentes, incluindo as que falharam" className="">
          <table className="tabela">
            <thead>
              <tr><th>Quando</th><th>E-mail</th><th>Resultado</th><th>IP</th></tr>
            </thead>
            <tbody>
              {dados.tentativas.map((t, i) => (
                <tr key={i}>
                  <td style={{ color: 'var(--fraco)' }}>{relativo(t.ts)}</td>
                  <td>{t.email ?? '—'}</td>
                  <td style={{ color: t.sucesso ? 'var(--bom)' : 'var(--grave)' }}>
                    {t.sucesso ? 'Entrou' : 'Falhou'}
                  </td>
                  <td style={{ color: 'var(--fraco)' }}>{t.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Cartao>
      </div>
    </>
  )
}
