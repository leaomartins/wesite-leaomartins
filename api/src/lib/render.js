import { parse } from 'node-html-parser'

/**
 * Gerador do index.html publicado.
 *
 * O template e o proprio index.html do repo, anotado com atributos data-cms. Ele
 * continua abrindo no navegador e renderizando igual, porque o texto que esta
 * escrito nele e o valor padrao — o painel so substitui o que foi editado. Isso
 * mantem CSS, <symbol id="lion"> e as regras de --mark-face documentadas no
 * README intocados: o painel troca texto, nunca estrutura.
 *
 * Anotacoes reconhecidas:
 *   data-cms="hero.titulo"            texto do elemento
 *   data-cms-attr="href=wa.link"      valor de atributo
 *   data-cms-lista="projetos"         repete o filho marcado com data-cms-item
 *   data-cms-campo="titulo"           dentro de um item da lista
 *   data-cms-se="resultado"           remove o no se o campo vier vazio
 */

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escapar = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c])

/**
 * Texto do painel entra escapado. Duas marcacoes sobrevivem, porque a pagina
 * depende delas: __destaque__ vira o <u> verde do herói e **negrito** vira
 * <strong>. Qualquer HTML digitado no painel sai como texto literal.
 */
function texto (valor) {
  return escapar(valor)
    .replace(/__(.+?)__/g, '<u>$1</u>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
}

/** Navega em "hero.titulo" dentro do objeto de conteudo. */
function buscar (dados, caminho) {
  return caminho.split('.').reduce((o, k) => (o == null ? undefined : o[k]), dados)
}

function preencherCampos (no, item) {
  // Condicionais primeiro, e numa passada propria: o link do case tem
  // data-cms-se sem data-cms-campo (o conteudo dele e o texto + a seta em SVG,
  // que o painel nao edita), entao a checagem nao pode viver dentro do laco de
  // campos. Projeto sem link perde o <a> inteiro em vez de virar href vazio.
  for (const alvo of no.querySelectorAll('[data-cms-se]')) {
    const cond = alvo.getAttribute('data-cms-se')
    alvo.removeAttribute('data-cms-se')
    if (!buscar(item, cond)) alvo.remove()
  }

  for (const alvo of no.querySelectorAll('[data-cms-campo]')) {
    const chave = alvo.getAttribute('data-cms-campo')
    const valor = buscar(item, chave)
    alvo.removeAttribute('data-cms-campo')
    if (valor === undefined) continue

    if (Array.isArray(valor)) {
      // tecnologias: o primeiro filho e o molde de uma tag
      const molde = alvo.firstElementChild
      if (molde) {
        alvo.set_content(valor.map((v) => {
          const c = molde.clone()
          c.set_content(texto(v))
          return c.toString()
        }).join(''))
      } else {
        alvo.set_content(texto(valor.join(', ')))
      }
    } else {
      alvo.set_content(texto(valor))
    }
  }

  for (const alvo of no.querySelectorAll('[data-cms-attr]')) {
    aplicarAttr(alvo, item)
  }
}

function aplicarAttr (no, dados) {
  // "href=link" ou "href=link,title=titulo"
  for (const par of no.getAttribute('data-cms-attr').split(',')) {
    const [attr, chave] = par.split('=').map((s) => s.trim())
    const valor = buscar(dados, chave)
    if (valor !== undefined && valor !== null) no.setAttribute(attr, String(valor))
  }
  no.removeAttribute('data-cms-attr')
}

/**
 * Le do template o texto que esta escrito em cada data-cms.
 *
 * E o que o painel mostra como placeholder do campo vazio: sem isso a tela de
 * Conteudo abriria com dez caixas em branco e daria a impressao de que o site
 * esta sem texto, quando na verdade ele esta usando o padrao do template.
 */
export function extrairPadroes (template) {
  const doc = parse(template)
  const padroes = {}
  for (const no of doc.querySelectorAll('[data-cms]')) {
    const chave = no.getAttribute('data-cms')
    padroes[chave] = no.rawTagName === 'meta'
      ? no.getAttribute('content') ?? ''
      : no.structuredText.trim()
  }
  return padroes
}

export function renderizar (template, dados) {
  const doc = parse(template, { comment: true, blockTextElements: { script: true, style: true } })

  // Listas primeiro: os itens gerados podem conter data-cms-attr proprio.
  for (const cont of doc.querySelectorAll('[data-cms-lista]')) {
    const chave = cont.getAttribute('data-cms-lista')
    cont.removeAttribute('data-cms-lista')
    const itens = buscar(dados, chave)
    const molde = cont.querySelector('[data-cms-item]')
    if (!molde) continue

    // Lista vazia mantem o que esta no template, pela mesma regra do campo de
    // texto em branco: vazio quer dizer "usa o padrao", nao "apaga".
    //
    // Sem isso, publicar antes de cadastrar o primeiro projeto trocaria os
    // quatro cases reais por uma secao vazia — e o unico aviso seria o site no
    // ar. Para tirar um projeto da vitrine existe o status 'rascunho'.
    if (!Array.isArray(itens) || itens.length === 0) {
      molde.removeAttribute('data-cms-item')
      continue
    }

    const html = itens.map((item) => {
      const c = parse(molde.toString()).firstChild
      c.removeAttribute('data-cms-item')
      preencherCampos(c, item)
      return c.toString()
    }).join('\n')
    cont.set_content(html)
  }

  for (const no of doc.querySelectorAll('[data-cms]')) {
    const chave = no.getAttribute('data-cms')
    no.removeAttribute('data-cms')
    const valor = buscar(dados, chave)
    if (valor === undefined || valor === null) continue
    // <meta data-cms="seo.descricao"> preenche o content, nao o conteudo do no
    if (no.rawTagName === 'meta') no.setAttribute('content', escapar(valor))
    else if (no.rawTagName === 'title') no.set_content(escapar(valor))
    else no.set_content(texto(valor))
  }

  for (const no of doc.querySelectorAll('[data-cms-attr]')) aplicarAttr(no, dados)

  // Varredura final: nenhum data-cms sobrevive na pagina publicada.
  //
  // Os passos acima removem a anotacao de cada no que processam, mas nem todo no
  // e processado — o molde de uma lista que caiu no padrao, por exemplo, fica
  // inteiro no lugar com os data-cms-campo dos filhos. Sem esta limpeza, a
  // marcacao interna do painel vaza para o HTML que vai ao ar.
  const ANOTACOES = ['data-cms', 'data-cms-lista', 'data-cms-item',
    'data-cms-campo', 'data-cms-attr', 'data-cms-se']
  for (const attr of ANOTACOES) {
    for (const no of doc.querySelectorAll(`[${attr}]`)) no.removeAttribute(attr)
  }

  return doc.toString()
}
