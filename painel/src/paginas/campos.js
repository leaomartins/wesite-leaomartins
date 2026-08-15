/**
 * Mapa dos textos editáveis do site.
 *
 * Cada `chave` aqui corresponde a um data-cms no index.html. Os dois arquivos se
 * acompanham: campo sem anotação no template salva no banco e nunca aparece no
 * site, e anotação sem campo aqui nunca chega a ser editada. Ao anotar um bloco
 * novo no index.html, acrescente-o nesta lista.
 */
export const SECOES = [
  {
    id: 'hero',
    titulo: 'Herói',
    descricao: 'A primeira dobra — o que a pessoa lê antes de decidir se continua.',
    campos: [
      { chave: 'hero.chapeu', rotulo: 'Chapéu', dica: 'a linha pequena acima do título' },
      {
        chave: 'hero.titulo',
        rotulo: 'Título',
        linhas: 2,
        dica: 'envolva em __duas underlines__ as palavras que recebem o destaque verde',
      },
      { chave: 'hero.texto', rotulo: 'Subtítulo', linhas: 3 },
      { chave: 'hero.cartao_titulo', rotulo: 'Título do cartão lateral' },
      { chave: 'hero.cartao_texto', rotulo: 'Texto do cartão lateral', linhas: 2 },
    ],
  },
  {
    id: 'servicos',
    titulo: 'Serviços',
    campos: [
      { chave: 'servicos.chapeu', rotulo: 'Chapéu' },
      { chave: 'servicos.titulo', rotulo: 'Título da seção', linhas: 2 },
    ],
  },
  {
    id: 'trabalhos',
    titulo: 'Trabalhos',
    descricao: 'Os cartões de projeto vêm da tela Projetos; aqui só o cabeçalho da seção.',
    campos: [
      { chave: 'trabalhos.chapeu', rotulo: 'Chapéu' },
      { chave: 'trabalhos.titulo', rotulo: 'Título da seção', linhas: 2 },
    ],
  },
  {
    id: 'clientes',
    titulo: 'Clientes',
    campos: [
      { chave: 'clientes.chapeu', rotulo: 'Chapéu' },
      { chave: 'clientes.titulo', rotulo: 'Título da seção', linhas: 2 },
      { chave: 'clientes.texto', rotulo: 'Texto de apoio', linhas: 2 },
    ],
  },
  {
    id: 'faq',
    titulo: 'Dúvidas',
    campos: [{ chave: 'faq.titulo', rotulo: 'Título da seção' }],
  },
  {
    id: 'final',
    titulo: 'Chamada final',
    campos: [
      { chave: 'final.titulo', rotulo: 'Título', linhas: 2 },
      { chave: 'final.texto', rotulo: 'Texto', linhas: 2 },
    ],
  },
  {
    id: 'rodape',
    titulo: 'Rodapé',
    campos: [{ chave: 'rodape.texto', rotulo: 'Descrição no rodapé', linhas: 3 }],
  },
]

export const TODAS_AS_CHAVES = SECOES.flatMap((s) => s.campos.map((c) => c.chave))
