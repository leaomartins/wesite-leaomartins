import { useEffect, useState } from 'react'
import { api, numero, duracao } from '../lib/api.js'
import { Cartao, Ficha, Carregando, Aviso } from '../componentes/ui.jsx'
import { GraficoSerie, Ranking } from '../componentes/Grafico.jsx'
import { Topo } from '../componentes/Layout.jsx'

const PERIODOS = [[7, '7 dias'], [30, '30 dias'], [90, '90 dias'], [365, '12 meses']]

const SERIES = [
  { chave: 'visitantes', rotulo: 'Visitantes', cor: 'var(--serie-1)' },
  { chave: 'visitas', rotulo: 'Páginas vistas', cor: 'var(--serie-2)' },
]

const NOME_EVENTO = {
  whatsapp_clique: 'Clique no WhatsApp',
  form_envio: 'Formulário enviado',
  faq_abre: 'Pergunta do FAQ aberta',
}

export function Analytics () {
  const [dias, setDias] = useState(30)
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState(null)

  useEffect(() => {
    setDados(null)
    api.get(`/api/analytics?dias=${dias}`).then(setDados).catch((e) => setErro(e.message))
  }, [dias])

  if (erro) return <Aviso>{erro}</Aviso>

  return (
    <>
      <Topo titulo="Analytics" sub="Coleta própria, direto do seu site — sem depender de conta de terceiro." />

      {/* Filtro numa linha so, acima dos graficos: mudar o periodo muda tudo
          abaixo de uma vez, entao ele nao pode viver dentro de um cartao. */}
      <div className="filtros">
        <div className="chips">
          {PERIODOS.map(([d, rotulo]) => (
            <button key={d} className={`chip ${dias === d ? 'ativo' : ''}`} onClick={() => setDias(d)}>
              {rotulo}
            </button>
          ))}
        </div>
      </div>

      {!dados ? <Carregando /> : (
        <>
          <div className="grade grade-4" style={{ marginBottom: 18 }}>
            <Ficha rotulo="Visitantes únicos" valor={dados.resumo.visitantes} />
            <Ficha rotulo="Páginas vistas" valor={dados.resumo.visitas} />
            <Ficha
              rotulo="Páginas por visitante"
              valor={dados.resumo.visitantes
                ? Math.round((dados.resumo.visitas / dados.resumo.visitantes) * 10) / 10
                : null}
              formato={(n) => n.toLocaleString('pt-BR')}
            />
            <Ficha
              rotulo="Tempo médio na página" valor={dados.resumo.duracao_media}
              formato={duracao} nota="Só conta quem ficou tempo suficiente para o site avisar"
            />
          </div>

          <Cartao titulo="Acessos no período" sub="Visitantes únicos e páginas vistas por dia" className="">
            <GraficoSerie dados={dados.serie} series={SERIES} altura={300} />
          </Cartao>

          <div className="grade grade-2" style={{ margin: '18px 0' }}>
            <Cartao titulo="Páginas mais vistas">
              <Ranking itens={dados.paginas} rotulo={(p) => p.caminho} valor={(p) => p.visitas} />
            </Cartao>
            <Cartao titulo="De onde vêm os acessos">
              <Ranking itens={dados.origens} rotulo={(o) => o.origem} valor={(o) => o.visitantes} />
            </Cartao>
          </div>

          <div className="grade grade-3" style={{ marginBottom: 18 }}>
            <Cartao titulo="Dispositivos">
              <Ranking itens={dados.dispositivos} rotulo={(d) => d.dispositivo} valor={(d) => d.visitantes} />
            </Cartao>
            <Cartao titulo="Navegadores">
              <Ranking itens={dados.navegadores} rotulo={(n) => n.navegador} valor={(n) => n.visitantes} />
            </Cartao>
            <Cartao titulo="Cidades" sub="Aproximada, pelo prefixo do IP">
              <Ranking
                itens={dados.cidades}
                rotulo={(c) => [c.cidade, c.uf].filter(Boolean).join(' — ')}
                valor={(c) => c.visitantes}
              />
            </Cartao>
          </div>

          <Cartao titulo="Conversões" sub="Cliques no WhatsApp e envios de formulário, por seção do site">
            {dados.eventos.length === 0
              ? <p style={{ color: 'var(--fraco)', fontSize: '.9rem', margin: 0 }}>
                  Nenhum evento no período.
                </p>
              : <table className="tabela">
                  <thead>
                    <tr><th>Ação</th><th>Seção</th><th className="num">Total</th></tr>
                  </thead>
                  <tbody>
                    {dados.eventos.map((e, i) => (
                      <tr key={i}>
                        <td style={{ color: 'var(--titulo)' }}>{NOME_EVENTO[e.tipo] ?? e.tipo}</td>
                        <td style={{ color: 'var(--fraco)' }}>{e.alvo}</td>
                        <td className="num">{numero(e.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>}
          </Cartao>
        </>
      )}
    </>
  )
}
