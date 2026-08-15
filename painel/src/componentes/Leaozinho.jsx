import { useState } from 'react'
import { Marca } from './Marca.jsx'

/**
 * O mascote 3D, nos estados do sheet "LEÃOZINHO EXPRESSÕES".
 *
 * Os arquivos ficam em painel/public/mascote/<estado>.png — exportados do sheet,
 * fundo transparente. Enquanto um estado nao existir, o componente cai no leão
 * da marca em SVG: o painel nunca mostra imagem quebrada, e da para usar a tela
 * inteira antes de os PNGs estarem prontos.
 */
const ESTADOS = [
  'neutro', 'seguindo', 'digitando', 'senha',
  'erro', 'carregando', 'sucesso', 'boas-vindas',
]

export function Leaozinho ({ estado = 'neutro', tamanho = 76, alt = '' }) {
  const [falhou, setFalhou] = useState(false)
  const nome = ESTADOS.includes(estado) ? estado : 'neutro'

  if (falhou) return <Marca tamanho={tamanho} rosto="var(--fundo)" />

  return (
    <img
      src={`/mascote/${nome}.png`}
      width={tamanho} height={tamanho}
      alt={alt}
      // alt vazio + aria-hidden quando o mascote so decora: o leitor de tela nao
      // deve anunciar "imagem" antes da frase que esta escrita ao lado.
      aria-hidden={alt ? undefined : 'true'}
      onError={() => setFalhou(true)}
      style={{ objectFit: 'contain' }}
    />
  )
}

/**
 * Mascote + frase. A frase e o conteudo; o mascote e o tom.
 * Nunca inverta — o painel precisa ser legivel com as imagens desligadas.
 */
export function Recado ({ estado, titulo, texto, tamanho = 76 }) {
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
 * Escolhe o estado a partir do que o dashboard encontrou. A ordem importa: o
 * que exige acao vem antes do que so celebra.
 */
export function recadoDoDia ({ contatos_novos = 0, contatos_semana = 0, projetos = 0, publicado_em }) {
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
