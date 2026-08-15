// Carrega no painel o conteúdo que hoje está no site.
//
//     npm run semear            (mostra o que faria)
//     npm run semear -- --gravar
//
// Os dados são lidos do próprio template (TEMPLATE no .env), não digitados aqui.
// É o que torna o resultado verificável: depois de semear, a prévia do painel
// tem de sair idêntica ao template renderizado sem banco nenhum. Se alguém
// alterar o index.html à mão, rodar de novo realinha o painel com a página.
//
// Reexecutar é seguro: conteúdo e SEO usam ON CONFLICT, e projeto é casado pelo
// slug — nada duplica.

import { readFile } from 'node:fs/promises'
import { parse } from 'node-html-parser'
import { q, um, pool } from '../lib/db.js'

const GRAVAR = process.argv.includes('--gravar')

const ENTIDADES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' }
const decodificar = (s) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTIDADES[m])

/**
 * Converte o HTML de um bloco de volta para o texto que o painel edita.
 *
 * É o caminho inverso do render: lá `__x__` vira `<u>x</u>`, aqui `<u>x</u>`
 * volta a ser `__x__`. Sem isso o destaque verde do herói se perderia na
 * primeira publicação feita pelo painel — o texto entraria escapado e o <u>
 * sumiria da página.
 */
function paraTextoDoPainel (html) {
  return decodificar(
    html
      .replace(/<u\b[^>]*>(.*?)<\/u>/gis, '__$1__')
      .replace(/<strong\b[^>]*>(.*?)<\/strong>/gis, '**$1**')
      .replace(/<b\b[^>]*>(.*?)<\/b>/gis, '**$1**')
      .replace(/<[^>]+>/g, ''),
  ).replace(/\s+/g, ' ').trim()
}

const texto = (no) => (no ? paraTextoDoPainel(no.innerHTML) : null)

// ------------------------------------------------------------------ leitura

const template = await readFile(process.env.TEMPLATE, 'utf8')
const doc = parse(template, { comment: false, blockTextElements: { script: true, style: true } })

// Blocos de texto: exatamente as chaves anotadas com data-cms no template.
const blocos = {}
for (const no of doc.querySelectorAll('[data-cms]')) {
  const chave = no.getAttribute('data-cms')
  if (chave.startsWith('seo.')) continue          // SEO tem tabela própria
  blocos[chave] = no.rawTagName === 'meta'
    ? decodificar(no.getAttribute('content') ?? '')
    : texto(no)
}

// Projetos: lidos pelas classes do cartão, que existem nos quatro — só o
// primeiro carrega as anotações data-cms, por ser o molde da lista.
const projetos = doc.querySelectorAll('.case').map((art, i) => {
  const tags = art.querySelectorAll('.stack span').map((s) => texto(s)).filter(Boolean)
  const link = art.querySelector('.case-link')?.getAttribute('href') ?? null
  const titulo = texto(art.querySelector('.case-body h3'))
  return {
    slug: titulo.normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60),
    titulo,
    cliente: texto(art.querySelector('.cname')),
    capa_sub: texto(art.querySelector('.cdom')),
    categoria: texto(art.querySelector('.case-tag')),
    solucao: texto(art.querySelector('.case-body p')),
    tecnologias: tags,
    link,
    status: 'publicado',
    // O primeiro cartão é o que a página mostra em primeiro lugar; manter isso
    // no banco preserva a ordem que já está no ar.
    destaque: i === 0,
    ordem: i + 1,
  }
})

const cabeca = {
  titulo: doc.querySelector('title')?.innerHTML?.trim(),
  descricao: doc.querySelector('meta[name="description"]')?.getAttribute('content'),
  og_titulo: doc.querySelector('meta[property="og:title"]')?.getAttribute('content'),
  og_descricao: doc.querySelector('meta[property="og:description"]')?.getAttribute('content'),
  og_imagem: doc.querySelector('meta[property="og:image"]')?.getAttribute('content'),
}
for (const k of Object.keys(cabeca)) if (cabeca[k]) cabeca[k] = decodificar(cabeca[k])

// Contato: puxado dos links da página, não digitado, pelo mesmo motivo do resto.
const zap = doc.querySelector('a[href*="wa.me"]')?.getAttribute('href') ?? ''
const config = {
  nome: 'Leão Martins',
  whatsapp: decodificar(doc.querySelector('a[href^="tel:"]')?.innerHTML?.trim() ?? ''),
  whatsapp_link: zap.split('?')[0],
  cidade: 'Mato Grosso do Sul',
  site: 'https://leaomartins.com.br',
}

// ------------------------------------------------------------------ relatório

console.log(`\nTemplate: ${process.env.TEMPLATE}\n`)
console.log(`Blocos de texto: ${Object.keys(blocos).length}`)
for (const [k, v] of Object.entries(blocos)) {
  console.log(`  ${k.padEnd(22)} ${v.length > 62 ? v.slice(0, 59) + '…' : v}`)
}
console.log(`\nProjetos: ${projetos.length}`)
for (const p of projetos) {
  console.log(`  ${(p.cliente ?? '').padEnd(12)} ${p.titulo.slice(0, 48)}`)
  console.log(`  ${''.padEnd(12)} ${p.tecnologias.join(', ')}${p.link ? ` · ${p.link}` : ' · sem link'}`)
}
console.log(`\nSEO: ${cabeca.titulo}`)
console.log(`     ${cabeca.descricao?.slice(0, 70)}…`)
console.log(`\nContato: ${config.whatsapp} · ${config.whatsapp_link}\n`)

if (!GRAVAR) {
  console.log('Nada foi gravado. Repita com --gravar para aplicar.\n')
  await pool.end()
  process.exit(0)
}

// ------------------------------------------------------------------ gravação

for (const [chave, valor] of Object.entries(blocos)) {
  await q(
    `INSERT INTO conteudo (chave, valor) VALUES ($1, $2)
     ON CONFLICT (chave) DO UPDATE SET valor = $2, atualizado_em = now()`,
    [chave, JSON.stringify(valor)],
  )
}

for (const p of projetos) {
  const existe = await um('SELECT id FROM projeto WHERE slug = $1', [p.slug])
  if (existe) {
    await q(
      `UPDATE projeto SET titulo=$2, cliente=$3, capa_sub=$4, categoria=$5, solucao=$6,
              tecnologias=$7, link=$8, status=$9, destaque=$10, ordem=$11, atualizado_em=now()
        WHERE id=$1`,
      [existe.id, p.titulo, p.cliente, p.capa_sub, p.categoria, p.solucao,
        p.tecnologias, p.link, p.status, p.destaque, p.ordem],
    )
  } else {
    await q(
      `INSERT INTO projeto (slug, titulo, cliente, capa_sub, categoria, solucao,
                            tecnologias, link, status, destaque, ordem)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [p.slug, p.titulo, p.cliente, p.capa_sub, p.categoria, p.solucao,
        p.tecnologias, p.link, p.status, p.destaque, p.ordem],
    )
  }
}

await q(
  `INSERT INTO seo (pagina, titulo, descricao, og_titulo, og_descricao, og_imagem)
   VALUES ('/', $1, $2, $3, $4, $5)
   ON CONFLICT (pagina) DO UPDATE SET
     titulo=$1, descricao=$2, og_titulo=$3, og_descricao=$4, og_imagem=$5, atualizado_em=now()`,
  [cabeca.titulo, cabeca.descricao, cabeca.og_titulo, cabeca.og_descricao, cabeca.og_imagem],
)

for (const [chave, valor] of Object.entries(config)) {
  await q(
    `INSERT INTO config (chave, valor) VALUES ($1,$2)
     ON CONFLICT (chave) DO UPDATE SET valor=$2, atualizado_em=now()`,
    [chave, JSON.stringify(valor)],
  )
}

await q(
  `INSERT INTO log_atividade (acao, entidade, detalhe)
   VALUES ('criou', 'conteudo', $1)`,
  [{ origem: 'semear', blocos: Object.keys(blocos).length, projetos: projetos.length }],
)

console.log('Gravado.\n')
await pool.end()
