import { useEffect, useRef, useState } from 'react'

/**
 * O Leãozinho, mascote do painel — as 8 poses do sheet oficial, recortadas em
 * painel/public/mascote/, todas em 300x400 com o personagem ancorado embaixo.
 *
 * As poses são bitmap 3D, então o que dá para animar é o enquadramento: troca de
 * pose com crossfade, respiração, e inclinação da cabeça acompanhando o ponteiro.
 * Piscar exigiria um quadro de olhos fechados que o sheet não tem — está listado
 * como pendência em PAINEL.md, e o componente já pega o arquivo sozinho quando
 * ele existir.
 */

export const POSES = [
  'neutro', 'seguindo', 'digitando', 'senha',
  'erro', 'carregando', 'sucesso', 'boas-vindas',
]

/** Poses em que ele não olha para o ponteiro — de propósito. */
const SEM_INCLINACAO = new Set(['senha', 'carregando', 'erro', 'sucesso', 'boas-vindas'])

const LIMITE_GRAUS = 8      // teto do giro: além disso o bitmap 2D denuncia que é plano
const SUAVIZACAO = 0.04     // fração do caminho até o alvo percorrida por quadro

/**
 * Tempo mínimo que uma pose fica na tela antes de dar lugar à próxima.
 *
 * Sem isso, mover e parar o mouse, ou passar de um campo ao outro, dispara
 * trocas encavaladas e o personagem pisca. Mudanças que chegam dentro da janela
 * não são perdidas: ficam agendadas, e vale a última.
 */
const PERMANENCIA = 780

/**
 * Duração do crossfade. Precisa casar com o `transition` de .mascote img no CSS.
 *
 * **PERMANENCIA tem de ser maior que FUSAO.** Se uma troca nova puder começar
 * antes de a anterior terminar, a imagem que estava a meio caminho de aparecer
 * vira a que sai — e a classe `saindo` a leva a opacidade cheia sem transição,
 * o que aparece como um salto. Ao mexer nestes números, mexa nos dois.
 */
const FUSAO = 760

export function Leaozinho ({ estado = 'neutro', tamanho = 380, alt = '', ponteiro }) {
  const caixa = useRef(null)
  const atual = useRef({ x: 0, y: 0 })
  const quadro = useRef(0)

  const pedida = POSES.includes(estado) ? estado : 'neutro'

  // `pose` é o que está na tela; `pedida` é o que o formulário quer mostrar. As
  // duas se separam para respeitar a permanência mínima.
  const [pose, setPose] = useState(pedida)
  const [saindo, setSaindo] = useState(null)
  const trocadaEm = useRef(0)

  useEffect(() => {
    if (pedida === pose) return

    // Um só registro de temporizador para os dois caminhos: antes, o timeout que
    // limpa `saindo` escapava da limpeza quando a troca vinha agendada.
    let limparFusao

    const aplicar = () => {
      trocadaEm.current = Date.now()
      // A pose que sai continua opaca por baixo durante a fusão. Se ela também
      // desaparecesse por opacidade, no meio do caminho as duas ficariam
      // semitransparentes ao mesmo tempo e o conjunto clarearia — é isso que
      // fazia a troca parecer um piscar em vez de uma dissolução.
      setSaindo(pose)
      setPose(pedida)
      limparFusao = setTimeout(() => setSaindo(null), FUSAO)
    }

    const espera = PERMANENCIA - (Date.now() - trocadaEm.current)
    const agendado = espera <= 0 ? (aplicar(), null) : setTimeout(aplicar, espera)

    return () => {
      if (agendado) clearTimeout(agendado)
      clearTimeout(limparFusao)
    }
  }, [pedida, pose])

  // O ponteiro é um objeto mutável que muda sem re-render — se o alvo fosse
  // calculado aqui no corpo do componente, ele congelaria no valor do último
  // render e a cabeça pararia de acompanhar. Quem lê o ponteiro é o laço.
  const seguir = useRef(true)
  seguir.current = !SEM_INCLINACAO.has(pose)
  const fonte = useRef(ponteiro)
  fonte.current = ponteiro

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    // O laço escreve custom properties direto no nó. Passar por estado do React
    // re-renderizaria a árvore a cada pixel do mouse; aqui só o compositor
    // trabalha, e transform/opacity não provocam layout.
    const passo = () => {
      const p = fonte.current
      const ligado = seguir.current && p && p.ativo
      const t = ligado
        ? { x: p.x * LIMITE_GRAUS, y: -p.y * LIMITE_GRAUS }
        : { x: 0, y: 0 }

      const a = atual.current
      const dx = t.x - a.x, dy = t.y - a.y

      if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
        a.x += dx * SUAVIZACAO
        a.y += dy * SUAVIZACAO
        const no = caixa.current
        if (no) {
          no.style.setProperty('--giro-y', `${a.x.toFixed(2)}deg`)
          no.style.setProperty('--giro-x', `${a.y.toFixed(2)}deg`)
        }
      }
      quadro.current = requestAnimationFrame(passo)
    }

    quadro.current = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro.current)
  }, [])

  return (
    <div
      ref={caixa}
      className={`mascote mascote-${pose}`}
      // aspect-ratio em vez de altura fixa: numa coluna estreita a largura cede
      // sozinha e o quadro acompanha, sem o personagem virar letterbox.
      style={{ width: tamanho, maxWidth: '100%', aspectRatio: '3 / 4' }}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : 'true'}
    >
      <div className="mascote-respira">
        {/* As 8 ficam no DOM e trocam por opacidade: pré-carregadas, sem piscada
            de imagem faltando na primeira vez que cada estado aparece. */}
        {POSES.map((p) => (
          <img
            key={p}
            // JPEG, e não PNG: são renders 3D, formato em que o PNG rendia 180 KB
            // por pose contra 39 KB aqui — 1,8 MB de tela de login viraram 310 KB.
            // Alfa não faz falta: o fundo é chapado e o recorte é máscara CSS.
            src={`/mascote/${p}.jpg`}
            alt=""
            aria-hidden="true"
            draggable="false"
            className={p === pose ? 'ativa' : p === saindo ? 'saindo' : undefined}
            decoding="async"
            loading="eager"
          />
        ))}
      </div>
    </div>
  )
}

/**
 * Rastreio de ponteiro para a página inteira, em um lugar só.
 *
 * Devolve um objeto mutável (não estado): quem lê é o laço de animação, e
 * transformar cada movimento do mouse em render do React derrubaria o quadro.
 * O `aoMover` avisa o pai só quando há mudança de estado a considerar.
 */
export function usarPonteiro (aoMover) {
  const ponteiro = useRef({ x: 0, y: 0, ativo: false })
  const retorno = useRef(aoMover)
  retorno.current = aoMover

  useEffect(() => {
    let ocioso
    const mover = (ev) => {
      // Normaliza para -1..1 com o centro da janela na origem.
      ponteiro.current.x = (ev.clientX / window.innerWidth) * 2 - 1
      ponteiro.current.y = (ev.clientY / window.innerHeight) * 2 - 1
      if (!ponteiro.current.ativo) {
        ponteiro.current.ativo = true
        retorno.current?.(true)
      }
      clearTimeout(ocioso)
      // Volta ao neutro só depois de 4,5s parado. Um limiar curto fazia ele
      // pingar entre atento e neutro a cada pausa da mão — mais troca de pose
      // do que interação de verdade.
      ocioso = setTimeout(() => {
        ponteiro.current.ativo = false
        retorno.current?.(false)
      }, 4500)
    }

    const sair = () => {
      clearTimeout(ocioso)
      ponteiro.current = { x: 0, y: 0, ativo: false }
      retorno.current?.(false)
    }

    // pointermove cobre mouse, caneta e toque no mesmo evento.
    window.addEventListener('pointermove', mover, { passive: true })
    document.addEventListener('pointerleave', sair)
    return () => {
      clearTimeout(ocioso)
      window.removeEventListener('pointermove', mover)
      document.removeEventListener('pointerleave', sair)
    }
  }, [])

  return ponteiro.current
}

/* ------------------------------------------------------ mascote no painel */

export function Recado ({ estado, titulo, texto, tamanho = 88 }) {
  return (
    <div className="leaozinho">
      <Leaozinho estado={estado} tamanho={tamanho} />
      <div className="fala">
        <strong>{titulo}</strong>
        {texto && <p>{texto}</p>}
      </div>
    </div>
  )
}

/**
 * Escolhe o recado do dashboard. A ordem importa: o que exige ação vem antes do
 * que só celebra. `recemEntrou` ganha de tudo — é a recepção logo após o login.
 */
export function recadoDoDia (cards, { recemEntrou, primeiroNome } = {}) {
  const { contatos_novos = 0, contatos_semana = 0, projetos = 0, publicado_em } = cards

  if (recemEntrou) {
    return {
      estado: 'boas-vindas',
      titulo: `Bem-vindo, ${primeiroNome}! 👋`,
      texto: contatos_novos > 0
        ? `Que bom ter você por aqui. Tem ${contatos_novos} contato(s) esperando resposta.`
        : 'Que bom ter você por aqui.',
    }
  }
  if (contatos_novos > 0) {
    return {
      estado: 'boas-vindas',
      titulo: contatos_novos === 1 ? 'Você tem 1 contato novo.' : `Você tem ${contatos_novos} contatos novos.`,
      texto: 'Ninguém esperou tanto quanto quem preencheu o formulário. Vale responder hoje.',
    }
  }
  if (projetos === 0) {
    return {
      estado: 'seguindo',
      titulo: 'Nenhum projeto publicado ainda.',
      texto: 'A vitrine é o que mais convence quem chega pelo Google. Cadastre o primeiro em Projetos.',
    }
  }
  if (!publicado_em) {
    return {
      estado: 'carregando',
      titulo: 'O site ainda não foi publicado pelo painel.',
      texto: 'Edite um texto em Conteúdo e clique em Publicar para o painel assumir o index.html.',
    }
  }
  if (contatos_semana > 0) {
    return {
      estado: 'sucesso',
      titulo: `Seu site recebeu ${contatos_semana} ${contatos_semana === 1 ? 'contato' : 'contatos'} esta semana.`,
      texto: 'Tudo em dia por aqui.',
    }
  }
  return {
    estado: 'neutro',
    titulo: 'Tudo certo por aqui.',
    texto: 'Sem pendências no painel. Bom momento para publicar um projeto novo.',
  }
}
