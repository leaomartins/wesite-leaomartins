import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { Cartao, Carregando, Aviso, Campo } from '../componentes/ui.jsx'
import { Topo } from '../componentes/Layout.jsx'

const LIMITES = { titulo: 60, descricao: 160 }

/** Régua do campo: verde dentro do limite, âmbar perto, vermelho passou. */
function Regua ({ valor, limite }) {
  const n = (valor ?? '').length
  const cor = n === 0 ? 'var(--fraco)'
    : n > limite ? 'var(--grave)'
      : n > limite * 0.9 ? 'var(--aviso)' : 'var(--bom)'
  return (
    <span style={{ color: cor, fontSize: '.79rem', fontWeight: 600 }}>
      {n}/{limite}{n > limite ? ' — o Google vai cortar' : ''}
    </span>
  )
}

export function Seo () {
  const [pagina, setPagina] = useState(null)
  const [analise, setAnalise] = useState([])
  const [erro, setErro] = useState(null)
  const [ok, setOk] = useState(null)

  async function carregar () {
    try {
      const [linhas, a] = await Promise.all([api.get('/api/seo'), api.get('/api/seo/analise')])
      setAnalise(a)
      setPagina(linhas.find((l) => l.pagina === '/') ?? {
        pagina: '/', titulo: '', descricao: '', og_titulo: '', og_descricao: '',
        og_imagem: '', palavras: [], noindex: false,
      })
    } catch (e) { setErro(e.message) }
  }

  useEffect(() => { carregar() }, [])

  async function salvar (e) {
    e.preventDefault()
    setErro(null); setOk(null)
    try {
      await api.put('/api/seo', pagina)
      await carregar()
      setOk('SEO salvo. Publique em Conteúdo para o site sair com as novas tags.')
    } catch (ex) { setErro(ex.message) }
  }

  if (!pagina) return <Carregando />
  const avisos = analise.find((a) => a.pagina === '/')?.avisos ?? []

  return (
    <>
      <Topo titulo="SEO" sub="As tags que o Google e o WhatsApp leem antes de qualquer pessoa." />

      <Aviso tipo="erro">{erro}</Aviso>
      <Aviso tipo="ok">{ok}</Aviso>

      {avisos.length > 0 && (
        <Cartao titulo="O que dá para melhorar" className="">
          <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {avisos.map((a, i) => (
              <li key={i} style={{ fontSize: '.89rem', color: a.nivel === 'erro' ? 'var(--grave)' : 'var(--texto)' }}>
                {a.texto}
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      <div style={{ height: 16 }} />

      <form onSubmit={salvar}>
        <Cartao titulo="Página inicial" sub="leaomartins.com.br/" className="">
          <Campo rotulo="Título" dica={<Regua valor={pagina.titulo} limite={LIMITES.titulo} />}>
            <input value={pagina.titulo ?? ''}
              onChange={(e) => setPagina({ ...pagina, titulo: e.target.value })} />
          </Campo>

          <Campo rotulo="Descrição" dica={<Regua valor={pagina.descricao} limite={LIMITES.descricao} />}>
            <textarea value={pagina.descricao ?? ''}
              onChange={(e) => setPagina({ ...pagina, descricao: e.target.value })} />
          </Campo>

          <div className="grade grade-2">
            <Campo rotulo="Título ao compartilhar" dica="Open Graph — vazio usa o título acima">
              <input value={pagina.og_titulo ?? ''}
                onChange={(e) => setPagina({ ...pagina, og_titulo: e.target.value })} />
            </Campo>
            <Campo rotulo="Imagem ao compartilhar" dica="1200×630">
              <input value={pagina.og_imagem ?? ''} placeholder="https://leaomartins.com.br/og-image.png"
                onChange={(e) => setPagina({ ...pagina, og_imagem: e.target.value })} />
            </Campo>
          </div>

          <Campo rotulo="Descrição ao compartilhar" dica="vazio usa a descrição acima">
            <textarea value={pagina.og_descricao ?? ''} style={{ minHeight: 70 }}
              onChange={(e) => setPagina({ ...pagina, og_descricao: e.target.value })} />
          </Campo>

          <Campo rotulo="Palavras-chave" dica="separadas por vírgula; servem para você se orientar, o Google ignora esta tag">
            <input value={(pagina.palavras ?? []).join(', ')}
              onChange={(e) => setPagina({
                ...pagina,
                palavras: e.target.value.split(',').map((p) => p.trim()).filter(Boolean),
              })} />
          </Campo>

          <label style={{ display: 'flex', gap: 9, alignItems: 'center', marginBottom: 18, cursor: 'pointer' }}>
            <input type="checkbox" checked={!!pagina.noindex} style={{ width: 'auto' }}
              onChange={(e) => setPagina({ ...pagina, noindex: e.target.checked })} />
            <span>Tirar da busca (noindex) — use só se quiser o site fora do Google</span>
          </label>

          <button className="btn btn-primario">Salvar SEO</button>
        </Cartao>
      </form>

      <div style={{ height: 16 }} />

      <Cartao titulo="Como o resultado aparece na busca" className="">
        {/* Previa: o mesmo corte que a SERP faz, para o limite deixar de ser
            numero abstrato e virar coisa que se ve. */}
        <div style={{ maxWidth: 600 }}>
          <div style={{ color: 'var(--fraco)', fontSize: '.8rem' }}>leaomartins.com.br</div>
          <div style={{ color: '#8ab4f8', fontSize: '1.15rem', fontFamily: 'Sora, sans-serif', margin: '2px 0 4px' }}>
            {(pagina.titulo || 'Sem título').slice(0, LIMITES.titulo)}
            {(pagina.titulo?.length ?? 0) > LIMITES.titulo && '…'}
          </div>
          <div style={{ fontSize: '.88rem', color: 'var(--texto)' }}>
            {(pagina.descricao || 'Sem descrição').slice(0, LIMITES.descricao)}
            {(pagina.descricao?.length ?? 0) > LIMITES.descricao && '…'}
          </div>
        </div>
      </Cartao>
    </>
  )
}
