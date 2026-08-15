import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, numero, porcento, relativo, data } from '../lib/api.js'
import { Cartao, Ficha, Carregando, Aviso, Selo, Vazio } from '../componentes/ui.jsx'
import { GraficoSerie, Ranking } from '../componentes/Grafico.jsx'
import { Recado, recadoDoDia } from '../componentes/Leaozinho.jsx'
import { Topo } from '../componentes/Layout.jsx'

const SERIES = [
  { chave: 'visitantes', rotulo: 'Visitantes', cor: 'var(--serie-1)' },
  { chave: 'visitas', rotulo: 'Páginas vistas', cor: 'var(--serie-2)' },
]

const FRASE = {
  criou: 'cadastrou', editou: 'atualizou', removeu: 'removeu',
  publicou: 'publicou', entrou: 'entrou no painel',
}

const NOME_ENTIDADE = {
  projeto: 'um projeto', lead: 'um contato', lead_nota: 'uma nota',
  conteudo: 'o conteúdo do site', seo: 'o SEO', site: 'o site',
  config: 'as configurações', sessao: '', senha: 'a senha',
  ecossistema: 'um sistema do ecossistema',
}

export function Visao ({ usuario, recemEntrou }) {
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState(null)

  useEffect(() => {
    api.get('/api/dashboard').then(setDados).catch((e) => setErro(e.message))
  }, [])

  if (erro) return <Aviso>{erro}</Aviso>
  if (!dados) return <Carregando />

  const { cards, serie, paginas, atividade, projetos, ecossistema } = dados
  const primeiroNome = usuario?.nome?.split(' ')[0] ?? 'Leão'
  const recado = recadoDoDia(cards, { recemEntrou, primeiroNome })

  return (
    <>
      <Topo
        titulo={`Olá, ${primeiroNome}`}
        sub="Veja o que está acontecendo com sua presença digital."
      >
        <Link className="btn btn-fantasma btn-mini" to="/projetos">+ Novo projeto</Link>
        <Link className="btn btn-fantasma btn-mini" to="/conteudo">Editar site</Link>
        <Link className="btn btn-primario btn-mini" to="/leads">Ver contatos</Link>
      </Topo>

      <div style={{ marginBottom: 22 }}>
        <Recado {...recado} />
      </div>

      <div className="grade grade-4" style={{ marginBottom: 18 }}>
        <Ficha rotulo="Visitantes hoje" valor={cards.visitantes_hoje} nota="Únicos, desde a meia-noite" />
        <Ficha
          rotulo="Visitantes no mês" valor={cards.visitantes_mes}
          comparacao={cards.visitantes_mes_anterior}
          nota="Primeiro mês de medição"
        />
        <Ficha
          rotulo="Contatos recebidos" valor={cards.contatos}
          nota={cards.contatos_novos ? `${cards.contatos_novos} sem resposta` : 'Nenhum pendente'}
        />
        <Ficha
          rotulo="Taxa de conversão" valor={cards.conversao} formato={porcento}
          nota="Visitantes que chamaram no WhatsApp ou preencheram o formulário"
        />
      </div>

      <div className="grade grade-analitica" style={{ marginBottom: 18 }}>
        <Cartao titulo="Acessos nos últimos 30 dias" sub="Visitantes únicos e páginas vistas por dia">
          <GraficoSerie dados={serie} series={SERIES} altura={280} />
        </Cartao>

        <Cartao titulo="Atividade recente">
          {atividade.length === 0
            ? <p style={{ color: 'var(--fraco)', fontSize: '.9rem', margin: 0 }}>
                Nada registrado ainda. Toda alteração feita no painel aparece aqui.
              </p>
            : <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 13 }}>
                {atividade.map((a, i) => (
                  <li key={i} style={{ display: 'flex', gap: 11, alignItems: 'flex-start' }}>
                    <span style={{
                      width: 7, height: 7, borderRadius: '50%', background: 'var(--acento)',
                      marginTop: 7, flex: '0 0 7px',
                    }} />
                    <div style={{ fontSize: '.89rem' }}>
                      <div style={{ color: 'var(--titulo)' }}>
                        Você {FRASE[a.acao] ?? a.acao} {NOME_ENTIDADE[a.entidade] ?? a.entidade ?? ''}
                        {a.detalhe?.titulo ? `: ${a.detalhe.titulo}` : ''}
                      </div>
                      <div style={{ color: 'var(--fraco)', fontSize: '.8rem' }}>{relativo(a.ts)}</div>
                    </div>
                  </li>
                ))}
              </ul>}
        </Cartao>
      </div>

      <div className="grade grade-2" style={{ marginBottom: 18 }}>
        <Cartao titulo="Páginas mais visitadas" sub="Últimos 30 dias">
          <Ranking
            itens={paginas}
            rotulo={(p) => p.caminho}
            valor={(p) => p.visitas}
          />
        </Cartao>

        <Cartao
          titulo="Meus projetos"
          sub={`${cards.projetos} publicados · ${cards.projetos_rascunho} em rascunho`}
          acao={<Link className="btn btn-fantasma btn-mini" to="/projetos">Gerenciar</Link>}
        >
          {projetos.length === 0
            ? <Vazio
                titulo="Nenhum projeto cadastrado"
                texto="A seção de trabalhos do site é o que mais convence quem chega pela busca."
                acao={<Link className="btn btn-primario btn-mini" to="/projetos">Cadastrar o primeiro</Link>}
              />
            : <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {projetos.map((p) => (
                  <li key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div>
                      <div style={{ color: 'var(--titulo)', fontWeight: 600, fontSize: '.92rem' }}>{p.titulo}</div>
                      <div style={{ color: 'var(--fraco)', fontSize: '.8rem' }}>
                        atualizado {relativo(p.atualizado_em)}
                      </div>
                    </div>
                    <Selo tipo={p.status}>{p.status === 'publicado' ? 'no ar' : p.status}</Selo>
                  </li>
                ))}
              </ul>}
        </Cartao>
      </div>

      <Cartao
        titulo="Meu ecossistema"
        sub="Seus outros sistemas, com o status da última checagem"
        acao={<Link className="btn btn-fantasma btn-mini" to="/configuracoes">Gerenciar</Link>}
      >
        {ecossistema.length === 0
          ? <p style={{ color: 'var(--fraco)', fontSize: '.9rem', margin: 0 }}>
              Nenhum sistema cadastrado. Adicione em Configurações para ter os atalhos aqui.
            </p>
          : <div className="grade grade-4">
              {ecossistema.map((s) => {
                // Tres estados, nao dois: nunca verificado nao e "fora do ar".
                // Pintar de vermelho quem so nao foi checado inventa um incidente.
                const online = s.ultimo_status >= 200 && s.ultimo_status < 400
                const cor = !s.ultimo_check ? 'var(--fraco)' : online ? 'var(--bom)' : 'var(--grave)'
                return (
                  <div key={s.id} className="cartao" style={{ padding: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      {/* cor + texto, nunca so a cor: "online" tem de ser legivel
                          para quem nao distingue verde de vermelho */}
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: cor }} />
                      <strong style={{ color: 'var(--titulo)', fontSize: '.92rem' }}>{s.nome}</strong>
                    </div>
                    <div style={{ color: 'var(--fraco)', fontSize: '.8rem', marginBottom: 12 }}>
                      {s.ultimo_check
                        ? `${online ? 'Online' : 'Fora do ar'} · ${relativo(s.ultimo_check)}`
                        : 'Nunca verificado'}
                    </div>
                    <a className="btn btn-fantasma btn-mini" href={s.url} target="_blank" rel="noopener noreferrer">
                      Acessar
                    </a>
                  </div>
                )
              })}
            </div>}
      </Cartao>

      <p style={{ color: 'var(--fraco)', fontSize: '.82rem', marginTop: 22 }}>
        Última publicação do site: {cards.publicado_em ? data(cards.publicado_em, true) : 'ainda não publicado pelo painel'}
        {' · '}
        {numero(cards.contatos_semana)} contato(s) nos últimos 7 dias
      </p>
    </>
  )
}
