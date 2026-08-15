import { useEffect, useState } from 'react'
import { api, relativo } from '../lib/api.js'
import { Cartao, Carregando, Aviso, Selo, Vazio, Campo } from '../componentes/ui.jsx'
import { Topo } from '../componentes/Layout.jsx'

const VAZIO = {
  titulo: '', cliente: '', capa_sub: '', categoria: '', resumo: '', problema: '',
  solucao: '', resultado: '', tecnologias: [], link: '', status: 'rascunho', destaque: false,
}

export function Projetos () {
  const [itens, setItens] = useState(null)
  const [edicao, setEdicao] = useState(null)
  const [erro, setErro] = useState(null)
  const [ok, setOk] = useState(null)

  const carregar = () => api.get('/api/projetos').then(setItens).catch((e) => setErro(e.message))
  useEffect(() => { carregar() }, [])

  async function salvar (e) {
    e.preventDefault()
    setErro(null); setOk(null)
    const corpo = { ...edicao, tecnologias: edicao.tecnologias ?? [] }
    try {
      if (edicao.id) await api.patch(`/api/projetos/${edicao.id}`, corpo)
      else await api.post('/api/projetos', corpo)
      setEdicao(null)
      setOk('Projeto salvo. Publique o site em Conteúdo para a mudança aparecer no ar.')
      carregar()
    } catch (ex) { setErro(ex.message) }
  }

  async function remover (p) {
    if (!confirm(`Remover "${p.titulo}"? Isso não pode ser desfeito.`)) return
    try { await api.del(`/api/projetos/${p.id}`); carregar() } catch (ex) { setErro(ex.message) }
  }

  // Mover na lista manda a ordem inteira: o servidor grava numa transacao, entao
  // a vitrine nunca fica meio reordenada.
  async function mover (indice, direcao) {
    const nova = [...itens]
    const destino = indice + direcao
    if (destino < 0 || destino >= nova.length) return
    ;[nova[indice], nova[destino]] = [nova[destino], nova[indice]]
    setItens(nova)
    try { await api.put('/api/projetos/ordem', { ids: nova.map((p) => p.id) }) }
    catch (ex) { setErro(ex.message); carregar() }
  }

  if (!itens) return <Carregando />

  return (
    <>
      <Topo titulo="Projetos" sub="A vitrine de trabalhos do site. A ordem aqui é a ordem que aparece no ar.">
        <button className="btn btn-primario btn-mini" onClick={() => setEdicao({ ...VAZIO })}>
          + Novo projeto
        </button>
      </Topo>

      <Aviso tipo="erro">{erro}</Aviso>
      <Aviso tipo="ok">{ok}</Aviso>

      {edicao && (
        <Cartao
          titulo={edicao.id ? `Editando: ${edicao.titulo}` : 'Novo projeto'}
          className=""
        >
          <form onSubmit={salvar}>
            {/* Os tres primeiros campos sao literalmente as tres linhas do cartao
                no site, de cima para baixo — capa, etiqueta e manchete. */}
            <div className="grade grade-3">
              <Campo rotulo="Nome na capa" id="cliente" dica="a marca, ex.: Peixuxo"
                value={edicao.cliente ?? ''}
                onChange={(e) => setEdicao({ ...edicao, cliente: e.target.value })} />
              <Campo rotulo="Linha da capa" id="capa_sub" dica="domínio ou contexto"
                value={edicao.capa_sub ?? ''}
                onChange={(e) => setEdicao({ ...edicao, capa_sub: e.target.value })} />
              <Campo rotulo="Categoria" id="categoria" dica="ex.: Software sob medida • IoT"
                value={edicao.categoria ?? ''}
                onChange={(e) => setEdicao({ ...edicao, categoria: e.target.value })} />
            </div>

            <Campo rotulo="Título" id="titulo" required
              dica="a manchete do cartão — o que o projeto resolveu"
              value={edicao.titulo}
              onChange={(e) => setEdicao({ ...edicao, titulo: e.target.value })} />

            <Campo rotulo="Descrição" dica="o parágrafo que aparece no cartão do site">
              <textarea value={edicao.solucao ?? ''}
                onChange={(e) => setEdicao({ ...edicao, solucao: e.target.value })} />
            </Campo>

            <div className="grade grade-3">
              <Campo rotulo="Resumo" dica="uso interno">
                <textarea value={edicao.resumo ?? ''}
                  onChange={(e) => setEdicao({ ...edicao, resumo: e.target.value })} />
              </Campo>
              <Campo rotulo="Problema" dica="uso interno">
                <textarea value={edicao.problema ?? ''}
                  onChange={(e) => setEdicao({ ...edicao, problema: e.target.value })} />
              </Campo>
              <Campo rotulo="Resultado" dica="com número, se houver">
                <textarea value={edicao.resultado ?? ''}
                  onChange={(e) => setEdicao({ ...edicao, resultado: e.target.value })} />
              </Campo>
            </div>

            <div className="grade grade-3">
              <Campo rotulo="Tecnologias" dica="separadas por vírgula"
                value={(edicao.tecnologias ?? []).join(', ')}
                onChange={(e) => setEdicao({
                  ...edicao,
                  tecnologias: e.target.value.split(',').map((t) => t.trim()).filter(Boolean),
                })} />
              <Campo rotulo="Link" dica="opcional" type="url" placeholder="https://"
                value={edicao.link ?? ''}
                onChange={(e) => setEdicao({ ...edicao, link: e.target.value })} />
              <Campo rotulo="Status">
                <select value={edicao.status}
                  onChange={(e) => setEdicao({ ...edicao, status: e.target.value })}>
                  <option value="rascunho">Rascunho — não aparece no site</option>
                  <option value="publicado">Publicado — aparece no site</option>
                  <option value="arquivado">Arquivado</option>
                </select>
              </Campo>
            </div>

            <label style={{ display: 'flex', gap: 9, alignItems: 'center', marginBottom: 18, cursor: 'pointer' }}>
              <input type="checkbox" checked={!!edicao.destaque} style={{ width: 'auto' }}
                onChange={(e) => setEdicao({ ...edicao, destaque: e.target.checked })} />
              <span>Em destaque — vai para o começo da lista no site</span>
            </label>

            <div className="barra-acoes">
              <button className="btn btn-primario">Salvar</button>
              <button type="button" className="btn btn-fantasma" onClick={() => setEdicao(null)}>
                Cancelar
              </button>
            </div>
          </form>
        </Cartao>
      )}

      {itens.length === 0 && !edicao
        ? <Vazio
            titulo="Nenhum projeto cadastrado"
            texto="Cada projeto vira um cartão na seção de trabalhos do site."
            acao={<button className="btn btn-primario" onClick={() => setEdicao({ ...VAZIO })}>Cadastrar o primeiro</button>}
          />
        : itens.length > 0 && (
          <Cartao>
            <table className="tabela">
              <thead>
                <tr>
                  <th style={{ width: 80 }}>Ordem</th>
                  <th>Projeto</th>
                  <th>Status</th>
                  <th>Atualizado</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {itens.map((p, i) => (
                  <tr key={p.id}>
                    <td>
                      <div style={{ display: 'flex', gap: 3 }}>
                        <button className="btn btn-fantasma btn-mini" aria-label="Subir"
                          disabled={i === 0} onClick={() => mover(i, -1)}>↑</button>
                        <button className="btn btn-fantasma btn-mini" aria-label="Descer"
                          disabled={i === itens.length - 1} onClick={() => mover(i, 1)}>↓</button>
                      </div>
                    </td>
                    <td>
                      <div style={{ color: 'var(--titulo)', fontWeight: 600 }}>
                        {p.destaque && <span title="Em destaque" style={{ color: 'var(--acento)' }}>★ </span>}
                        {p.titulo}
                      </div>
                      <div style={{ color: 'var(--fraco)', fontSize: '.8rem' }}>
                        {p.cliente ? `${p.cliente} · ` : ''}/{p.slug}
                      </div>
                    </td>
                    <td><Selo tipo={p.status}>{p.status}</Selo></td>
                    <td style={{ color: 'var(--fraco)' }}>{relativo(p.atualizado_em)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button className="btn btn-fantasma btn-mini" onClick={() => setEdicao(p)}>Editar</button>
                        <button className="btn btn-perigo btn-mini" onClick={() => remover(p)}>Remover</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Cartao>
        )}
    </>
  )
}
