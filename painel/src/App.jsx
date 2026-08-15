import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { api } from './lib/api.js'
import { Layout } from './componentes/Layout.jsx'
import { Carregando } from './componentes/ui.jsx'
import { Login } from './paginas/Login.jsx'
import { Visao } from './paginas/Visao.jsx'
import { Projetos } from './paginas/Projetos.jsx'
import { Conteudo } from './paginas/Conteudo.jsx'
import { Leads } from './paginas/Leads.jsx'
import { Analytics } from './paginas/Analytics.jsx'
import { Seo } from './paginas/Seo.jsx'
import { Config } from './paginas/Config.jsx'
import { Seguranca } from './paginas/Seguranca.jsx'
import { Atividades } from './paginas/Atividades.jsx'

export function App () {
  // null = ainda perguntando ao servidor; false = deslogado. Sem esse terceiro
  // estado a tela de login pisca por um instante em toda recarga de quem ja
  // esta autenticado.
  const [usuario, setUsuario] = useState(null)
  const [contadores, setContadores] = useState({})
  // Só é verdade na primeira tela depois do login — a recepção do leãozinho não
  // deve reaparecer a cada vez que você volta para a Visão geral.
  const [recemEntrou, setRecemEntrou] = useState(false)

  useEffect(() => {
    api.get('/api/auth/eu')
      .then(({ usuario }) => setUsuario(usuario))
      .catch(() => setUsuario(false))
  }, [])

  useEffect(() => {
    if (!usuario) return
    api.get('/api/leads?status=novo')
      .then(({ porStatus }) => setContadores({ leads: porStatus.novo }))
      .catch(() => {})
  }, [usuario])

  async function sair () {
    await api.post('/api/auth/logout').catch(() => {})
    setUsuario(false)
    setRecemEntrou(false)
  }

  function entrar (novo, { recemEntrou: recem } = {}) {
    setRecemEntrou(!!recem)
    setUsuario(novo)
  }

  if (usuario === null) return <Carregando texto="Abrindo o painel…" />
  if (usuario === false) return <Login aoEntrar={entrar} />

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout usuario={usuario} contadores={contadores} aoSair={sair} />}>
          <Route index element={<Visao usuario={usuario} recemEntrou={recemEntrou} />} />
          <Route path="projetos" element={<Projetos />} />
          <Route path="conteudo" element={<Conteudo />} />
          <Route path="leads" element={<Leads />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="seo" element={<Seo />} />
          <Route path="configuracoes" element={<Config />} />
          <Route path="seguranca" element={<Seguranca />} />
          <Route path="atividades" element={<Atividades />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
