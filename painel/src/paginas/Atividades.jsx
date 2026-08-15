import { useEffect, useState } from 'react'
import { api, data } from '../lib/api.js'
import { Cartao, Carregando, Aviso, Vazio } from '../componentes/ui.jsx'
import { Topo } from '../componentes/Layout.jsx'

const ACAO = {
  criou: 'cadastrou', editou: 'atualizou', removeu: 'removeu',
  publicou: 'publicou', entrou: 'entrou no painel',
}

const ENTIDADE = {
  projeto: 'projeto', lead: 'contato', lead_nota: 'nota de contato',
  conteudo: 'conteúdo do site', seo: 'SEO', site: 'site',
  config: 'configurações', sessao: '', senha: 'senha',
  ecossistema: 'sistema do ecossistema',
}

export function Atividades () {
  const [itens, setItens] = useState(null)
  const [pagina, setPagina] = useState(0)
  const [erro, setErro] = useState(null)

  useEffect(() => {
    api.get(`/api/atividades?pagina=${pagina}`).then(setItens).catch((e) => setErro(e.message))
  }, [pagina])

  if (erro) return <Aviso>{erro}</Aviso>
  if (!itens) return <Carregando />

  return (
    <>
      <Topo titulo="Atividades" sub="Tudo que foi alterado dentro do painel." />

      {itens.length === 0
        ? <Vazio titulo="Nada registrado nesta página" />
        : (
          <Cartao className="">
            <table className="tabela">
              <thead>
                <tr><th>Quando</th><th>Quem</th><th>O quê</th><th>IP</th></tr>
              </thead>
              <tbody>
                {itens.map((a, i) => (
                  <tr key={i}>
                    <td style={{ color: 'var(--fraco)', whiteSpace: 'nowrap' }}>{data(a.ts, true)}</td>
                    <td>{a.nome ?? 'sistema'}</td>
                    <td style={{ color: 'var(--titulo)' }}>
                      {ACAO[a.acao] ?? a.acao} {ENTIDADE[a.entidade] ?? a.entidade ?? ''}
                      {a.detalhe?.titulo && <span style={{ color: 'var(--fraco)' }}> — {a.detalhe.titulo}</span>}
                      {a.detalhe?.chaves && <span style={{ color: 'var(--fraco)' }}> — {a.detalhe.chaves.length} campo(s)</span>}
                      {a.detalhe?.md5 && <span style={{ color: 'var(--fraco)' }}> — md5 {a.detalhe.md5.slice(0, 8)}</span>}
                    </td>
                    <td style={{ color: 'var(--fraco)' }}>{a.ip ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Cartao>
        )}

      <div className="barra-acoes" style={{ marginTop: 16 }}>
        <button className="btn btn-fantasma btn-mini" disabled={pagina === 0}
          onClick={() => setPagina((p) => p - 1)}>Anteriores</button>
        <button className="btn btn-fantasma btn-mini" disabled={itens.length < 50}
          onClick={() => setPagina((p) => p + 1)}>Mais antigas</button>
      </div>
    </>
  )
}
