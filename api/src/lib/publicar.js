import { readFile, writeFile, rename, chmod, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { q, um } from './db.js'
import { renderizar } from './render.js'

/** Junta conteudo + projetos + SEO no objeto que o template consome. */
export async function montarDados () {
  const blocos = await q('SELECT chave, valor FROM conteudo')
  const dados = {}
  for (const { chave, valor } of blocos) {
    // chaves sao "hero.titulo": monta o objeto aninhado
    const partes = chave.split('.')
    let alvo = dados
    while (partes.length > 1) alvo = (alvo[partes.shift()] ??= {})
    alvo[partes[0]] = valor
  }

  dados.projetos = await q(
    `SELECT p.slug, p.titulo, p.cliente, p.capa_sub, p.categoria, p.resumo,
            p.problema, p.solucao, p.resultado, p.tecnologias, p.link,
            m.arquivo AS capa, m.alt AS capa_alt
       FROM projeto p LEFT JOIN media m ON m.id = p.capa_media_id
      WHERE p.status = 'publicado'
      ORDER BY p.destaque DESC, p.ordem, p.id`,
  )

  const seo = await um("SELECT * FROM seo WHERE pagina = '/'")
  if (seo) {
    dados.seo = {
      titulo: seo.titulo,
      descricao: seo.descricao,
      og_titulo: seo.og_titulo ?? seo.titulo,
      og_descricao: seo.og_descricao ?? seo.descricao,
      og_imagem: seo.og_imagem,
    }
  }

  return dados
}

/**
 * Gera o index.html e troca o arquivo do docroot.
 *
 * Duas armadilhas do servidor, ambas documentadas em deploy/README.md e ambas
 * silenciosas: o nginx roda como www-data e devolve 403 em arquivo que nao
 * consegue ler (daí o chmod 644 explicito), e substituir o arquivo no lugar
 * durante a escrita serviria HTML pela metade (daí escrever .tmp e renomear —
 * rename e atomico dentro do mesmo sistema de arquivos).
 */
export async function publicar (req) {
  const destino = join(process.env.DOCROOT, 'index.html')
  const tmp = `${destino}.tmp`

  try {
    const template = await readFile(process.env.TEMPLATE, 'utf8')
    const html = renderizar(template, await montarDados())

    await writeFile(tmp, html, 'utf8')
    await chmod(tmp, 0o644)
    await rename(tmp, destino)

    const md5 = createHash('md5').update(html).digest('hex')
    const { size } = await stat(destino)
    await q(
      'INSERT INTO publicacao (usuario_id, md5, bytes, ok) VALUES ($1,$2,$3,true)',
      [req?.usuario?.usuario_id ?? null, md5, size],
    )
    return { ok: true, md5, bytes: size }
  } catch (e) {
    await q(
      'INSERT INTO publicacao (usuario_id, ok, erro) VALUES ($1,false,$2)',
      [req?.usuario?.usuario_id ?? null, e.message],
    ).catch(() => {})
    throw e
  }
}
