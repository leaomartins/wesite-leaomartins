import { useEffect, useState } from 'react'
import { api, data, relativo } from '../lib/api.js'
import { Cartao, Carregando, Aviso, Selo, Vazio, Campo } from '../componentes/ui.jsx'
import { Topo } from '../componentes/Layout.jsx'

const STATUS = [
  ['novo', 'Novo'],
  ['em_conversa', 'Em conversa'],
  ['proposta', 'Proposta enviada'],
  ['fechado', 'Fechado'],
  ['perdido', 'Perdido'],
]

const ORIGEM = {
  formulario: 'Formulário do site',
  whatsapp: 'WhatsApp',
  manual: 'Cadastro manual',
}

/**
 * O utm_source, quando existe, diz mais que a origem: "veio do Instagram" é
 * informação, "veio do formulário" já está implícito na tela. Como o utm chega
 * cru da URL, ele entra com a primeira letra maiúscula para "instagram" e
 * "Instagram" não virarem duas origens diferentes aos olhos de quem lê.
 */
function origemDe (lead) {
  const utm = lead.utm?.utm_source
  if (utm) return utm.charAt(0).toUpperCase() + utm.slice(1)
  return ORIGEM[lead.origem] ?? lead.origem
}

const soDigitos = (t) => (t ?? '').replace(/\D/g, '')

/** Link de WhatsApp com DDI. Numero brasileiro sem o 55 abre conversa vazia. */
function linkWhatsapp (numero, nome) {
  const d = soDigitos(numero)
  if (d.length < 10) return null
  const completo = d.startsWith('55') ? d : `55${d}`
  const texto = encodeURIComponent(`Olá, ${(nome ?? '').split(' ')[0]}! Aqui é o Leão Martins, do leaomartins.com.br.`)
  return `https://wa.me/${completo}?text=${texto}`
}

export function Leads () {
  const [dados, setDados] = useState(null)
  const [filtro, setFiltro] = useState('')
  const [busca, setBusca] = useState('')
  const [aberto, setAberto] = useState(null)
  const [nota, setNota] = useState('')
  const [erro, setErro] = useState(null)

  function carregar () {
    const p = new URLSearchParams()
    if (filtro) p.set('status', filtro)
    if (busca) p.set('busca', busca)
    return api.get(`/api/leads?${p}`).then(setDados).catch((e) => setErro(e.message))
  }

  useEffect(() => { carregar() }, [filtro, busca])

  async function trocarStatus (lead, status) {
    try {
      await api.patch(`/api/leads/${lead.id}`, { status })
      if (aberto?.id === lead.id) setAberto({ ...aberto, status })
      carregar()
    } catch (e) { setErro(e.message) }
  }

  async function abrir (lead) {
    setNota('')
    try { setAberto(await api.get(`/api/leads/${lead.id}`)) } catch (e) { setErro(e.message) }
  }

  async function adicionarNota (e) {
    e.preventDefault()
    if (!nota.trim()) return
    try {
      await api.post(`/api/leads/${aberto.id}/notas`, { texto: nota })
      setNota('')
      abrir(aberto)
    } catch (ex) { setErro(ex.message) }
  }

  if (!dados) return <Carregando />
  const { itens, porStatus } = dados

  return (
    <>
      <Topo
        titulo="Leads"
        sub="Quem preencheu o formulário do site, com o estágio de cada conversa."
      />

      <Aviso tipo="erro">{erro}</Aviso>

      <div className="filtros">
        <div className="chips">
          <button className={`chip ${filtro === '' ? 'ativo' : ''}`} onClick={() => setFiltro('')}>
            Todos ({itens.length})
          </button>
          {STATUS.map(([chave, rotulo]) => (
            <button key={chave} className={`chip ${filtro === chave ? 'ativo' : ''}`}
              onClick={() => setFiltro(chave)}>
              {rotulo} ({porStatus[chave] ?? 0})
            </button>
          ))}
        </div>
        <input
          placeholder="Buscar por nome, e-mail ou WhatsApp"
          value={busca} onChange={(e) => setBusca(e.target.value)}
          style={{
            marginLeft: 'auto', minWidth: 260, background: 'var(--superficie-2)',
            border: '1px solid var(--linha-forte)', borderRadius: 10,
            padding: '9px 13px', color: 'var(--titulo)', fontFamily: 'inherit',
          }}
        />
      </div>

      {itens.length === 0
        ? <Vazio
            titulo={filtro || busca ? 'Nenhum contato com esse filtro' : 'Nenhum contato ainda'}
            texto={filtro || busca
              ? 'Limpe o filtro para ver todos.'
              : 'Os contatos aparecem aqui assim que alguém preencher o formulário do site.'}
          />
        : (
          <div className="grade" style={{ gridTemplateColumns: aberto ? '1.4fr 1fr' : '1fr' }}>
            <Cartao>
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Contato</th>
                    <th>Origem</th>
                    <th>Status</th>
                    <th>Recebido</th>
                  </tr>
                </thead>
                <tbody>
                  {itens.map((l) => (
                    <tr key={l.id} onClick={() => abrir(l)} style={{ cursor: 'pointer' }}>
                      <td>
                        <div style={{ color: 'var(--titulo)', fontWeight: 600 }}>{l.nome ?? '—'}</div>
                        <div style={{ color: 'var(--fraco)', fontSize: '.8rem' }}>
                          {[l.whatsapp, l.email].filter(Boolean).join(' · ')}
                        </div>
                      </td>
                      <td style={{ color: 'var(--fraco)' }}>{origemDe(l)}</td>
                      <td><Selo tipo={l.status}>{STATUS.find(([c]) => c === l.status)?.[1] ?? l.status}</Selo></td>
                      <td style={{ color: 'var(--fraco)' }}>{relativo(l.criado_em)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Cartao>

            {aberto && (
              <Cartao
                titulo={aberto.nome ?? 'Contato'}
                sub={`Recebido em ${data(aberto.criado_em, true)}`}
                acao={<button className="btn btn-fantasma btn-mini" onClick={() => setAberto(null)}>Fechar</button>}
              >
                <div className="campo">
                  <label>Status</label>
                  <select value={aberto.status} onChange={(e) => trocarStatus(aberto, e.target.value)}>
                    {STATUS.map(([c, r]) => <option key={c} value={c}>{r}</option>)}
                  </select>
                </div>

                <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '8px 14px', margin: '0 0 18px', fontSize: '.89rem' }}>
                  {[
                    ['WhatsApp', aberto.whatsapp],
                    ['E-mail', aberto.email],
                    ['Empresa', aberto.empresa],
                    ['Página', aberto.pagina],
                    ['Origem', origemDe(aberto)],
                    ['Campanha', aberto.utm?.utm_campaign],
                  ].filter(([, v]) => v).map(([k, v]) => (
                    <div key={k} style={{ display: 'contents' }}>
                      <dt style={{ color: 'var(--fraco)' }}>{k}</dt>
                      <dd style={{ margin: 0, color: 'var(--titulo)', wordBreak: 'break-word' }}>{v}</dd>
                    </div>
                  ))}
                </dl>

                {aberto.mensagem && (
                  <div style={{
                    background: 'var(--superficie-2)', borderRadius: 10, padding: '12px 14px',
                    fontSize: '.9rem', marginBottom: 18, whiteSpace: 'pre-wrap',
                  }}>
                    {aberto.mensagem}
                  </div>
                )}

                {linkWhatsapp(aberto.whatsapp, aberto.nome) && (
                  <a className="btn btn-primario" style={{ width: '100%', marginBottom: 18 }}
                    href={linkWhatsapp(aberto.whatsapp, aberto.nome)}
                    target="_blank" rel="noopener noreferrer">
                    Responder no WhatsApp
                  </a>
                )}

                <h4 style={{ fontSize: '.9rem', marginBottom: 10 }}>Anotações</h4>
                {aberto.notas?.length > 0 && (
                  <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 12px', display: 'flex', flexDirection: 'column', gap: 9 }}>
                    {aberto.notas.map((n) => (
                      <li key={n.id} style={{ fontSize: '.87rem' }}>
                        <div style={{ color: 'var(--texto)', whiteSpace: 'pre-wrap' }}>{n.texto}</div>
                        <div style={{ color: 'var(--fraco)', fontSize: '.78rem' }}>{relativo(n.criado_em)}</div>
                      </li>
                    ))}
                  </ul>
                )}
                <form onSubmit={adicionarNota}>
                  <Campo>
                    <textarea placeholder="O que foi combinado nessa conversa?"
                      value={nota} onChange={(e) => setNota(e.target.value)} style={{ minHeight: 70 }} />
                  </Campo>
                  <button className="btn btn-fantasma btn-mini" disabled={!nota.trim()}>Adicionar nota</button>
                </form>
              </Cartao>
            )}
          </div>
        )}
    </>
  )
}
