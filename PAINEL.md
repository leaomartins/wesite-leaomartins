# Painel — painel.leaomartins.com.br

Central da marca: conteúdo do site, projetos, leads, medição de acesso e SEO em
um lugar só. O site público continua sendo um HTML estático — o painel **gera**
esse arquivo, em vez de servir a página.

## Como as peças se encaixam

```
leaomartins.com.br            painel.leaomartins.com.br
  index.html (estático)         painel/dist  (SPA React)
       │                             │
       │  /c  /f/lead                │  /api/*
       └──────────► nginx ◄──────────┘
                      │
              127.0.0.1:4010  (api/, Fastify, systemd)
                      │
              PostgreSQL 12, schema `leao`
```

- **`index.html` é o template**, anotado com `data-cms`. Ele abre no navegador e
  renderiza igual ao que está no ar — o texto escrito nele é o valor padrão.
- **Publicar** lê o template, aplica o conteúdo do banco e troca o
  `/var/www/leaomartins/index.html` de uma vez (`.tmp` + `rename`, `chmod 644`).
- **Medição e formulário** batem na origem do próprio site (`/c`, `/f/lead`), que
  o nginx repassa para a API. Sem CORS, sem cookie, sem script de terceiro.

## Rodar localmente

```bash
createdb leaomartins_dev
psql -d leaomartins_dev -f db/schema.sql

cd api && npm install
cp .env.example .env        # ajuste DATABASE_URL, TEMPLATE e DOCROOT
npm run criar-usuario -- leao@linksti.com.br "Leão Martins"
npm run dev                 # :4010

cd ../painel && npm install
npm run dev                 # :5173, com proxy para a API
```

## Publicar no servidor

Requisitos que precisam existir antes: um registro **A de
`painel.leaomartins.com.br` apontando para 45.234.69.132** e o certificado
emitido pelo certbot. Sem o DNS, o certbot falha e o painel não sobe em HTTPS.

```bash
# 1. banco
sudo -u postgres createdb leaomartins
sudo -u postgres psql -c "CREATE USER leao_painel WITH PASSWORD 'GERE_UMA_SENHA';"
sudo -u postgres psql -d leaomartins -f db/schema.sql
sudo -u postgres psql -d leaomartins -c "GRANT USAGE ON SCHEMA leao TO leao_painel;"
sudo -u postgres psql -d leaomartins -c "GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA leao TO leao_painel;"
sudo -u postgres psql -d leaomartins -c "GRANT USAGE ON ALL SEQUENCES IN SCHEMA leao TO leao_painel;"

# 2. codigo da API
ssh leao-vps 'mkdir -p /opt/leao-painel'
scp -r api leao-vps:/opt/leao-painel/
ssh leao-vps 'cd /opt/leao-painel/api && npm ci --omit=dev'
# crie /opt/leao-painel/api/.env a partir do .env.example, com:
#   SAL_VISITANTE=$(openssl rand -hex 32)
#   TEMPLATE=/opt/leao-painel/template/index.html
#   DOCROOT=/var/www/leaomartins
ssh leao-vps 'chmod 600 /opt/leao-painel/api/.env'

# 3. o template (o index.html anotado deste repo)
ssh leao-vps 'mkdir -p /opt/leao-painel/template'
scp index.html leao-vps:/opt/leao-painel/template/

# 4. servico
scp deploy/leao-painel.service leao-vps:~/
ssh leao-vps 'sudo cp ~/leao-painel.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now leao-painel'

# 5. painel (SPA)
cd painel && npm run build
ssh leao-vps 'mkdir -p /var/www/painel-leaomartins'
scp -r dist/* leao-vps:/var/www/painel-leaomartins/
ssh leao-vps 'cd /var/www/painel-leaomartins && chmod -R a+rX .'

# 6. nginx
scp deploy/nginx-painel.leaomartins.com.br.conf leao-vps:~/
ssh leao-vps 'sudo cp ~/nginx-painel.leaomartins.com.br.conf /etc/nginx/sites-available/painel.leaomartins.com.br && sudo ln -sf /etc/nginx/sites-available/painel.leaomartins.com.br /etc/nginx/sites-enabled/'
# o vhost do site tambem mudou: ele agora repassa /c e /f/
scp deploy/nginx-leaomartins.com.br.conf leao-vps:~/
ssh leao-vps 'sudo cp /etc/nginx/sites-available/leaomartins.com.br ~/vhost-leaomartins-$(date +%F-%H%M%S).bak'
ssh leao-vps 'sudo cp ~/nginx-leaomartins.com.br.conf /etc/nginx/sites-available/leaomartins.com.br'
ssh leao-vps 'sudo nginx -t && sudo systemctl reload nginx'

# 7. usuario do painel
ssh -t leao-vps 'cd /opt/leao-painel/api && npm run criar-usuario -- leao@linksti.com.br "Leão Martins"'
```

> `nginx -t` valida os **16** sites do servidor, não só estes dois. Use sempre
> `reload`, nunca `restart`.

O `chmod` do passo 5 não é opcional, pela mesma razão do site: os arquivos saem
do macOS com modo `600` e o nginx roda como `www-data`.

## Carregar o site no painel

```bash
cd /opt/leao-painel/api
sudo -u link npm run semear             # mostra o que faria
sudo -u link npm run semear -- --gravar # aplica
```

Lê o **próprio template** e grava no painel os 16 blocos de texto, os 4 projetos
(com capa, categoria, tecnologias e link), o SEO da home e os dados de contato.
Nada é digitado no script — é isso que torna o resultado verificável: depois de
semear, o template renderizado sem banco nenhum e o que o painel publicaria são
idênticos.

Reexecutar é seguro (conteúdo e SEO por `ON CONFLICT`, projeto casado por slug).
Se alguém editar o `index.html` à mão, rodar de novo realinha o painel com a
página.

## Rotina

- **Editar texto** → Conteúdo → Salvar → **Publicar site**. Salvar guarda o
  rascunho; só Publicar troca o arquivo no ar.
- **Prévia** antes de publicar: botão "Ver prévia" (`/api/conteudo/preview`),
  que gera o mesmo HTML sem gravar nada.
- **Trocar a senha esquecida**: não há fluxo de "esqueci minha senha" (exigiria
  SMTP para um usuário só). O caminho é
  `npm run criar-usuario -- <email>` no servidor, que redefine a senha e encerra
  todas as sessões.

## Tornar um bloco novo editável

Dois arquivos, sempre os dois:

1. `index.html` — anote o elemento: `<h2 data-cms="servicos.titulo">…</h2>`
2. `painel/src/paginas/campos.js` — acrescente `{ chave: 'servicos.titulo', rotulo: '…' }`

Anotação sem campo nunca é editada; campo sem anotação salva no banco e não
aparece no site.

Anotações disponíveis:

| Atributo | O que faz |
|---|---|
| `data-cms="chave"` | troca o texto do elemento (ou o `content`, num `<meta>`) |
| `data-cms-attr="href=chave"` | troca um atributo |
| `data-cms-lista="projetos"` | repete o filho marcado com `data-cms-item` |
| `data-cms-campo="titulo"` | preenche um campo dentro do item da lista |
| `data-cms-se="link"` | remove o elemento se o campo vier vazio |

No texto editado pelo painel, `__assim__` vira o `<u>` verde do herói e
`**assim**` vira `<strong>`. Todo o resto é escapado — HTML digitado no painel
sai como texto literal na página, de propósito.

## Privacidade da medição

Não há cookie, `localStorage` nem identificador persistente. Cada pageview
guarda `sha256(sal + dia + ip + user-agent)`, truncado — dá para contar
visitante único do dia, não dá para seguir a mesma pessoa entre dias nem
reconstruir quem é. IP cru nunca chega ao banco; a cidade vem de uma consulta
por prefixo `/24`, guardada em cache.

É por isso que a página não pede consentimento de cookie: não há nenhum.

## O leãozinho

As 8 poses vivem em `painel/public/mascote/*.jpg`, recortadas da folha
"Guia de Expressões do Leãozinho" e normalizadas em 300×400 com o personagem
ancorado na base — se os quadros tivessem alturas diferentes, ele saltaria de
tamanho a cada troca de estado.

JPEG e não PNG: são renders 3D, formato em que o PNG custava 180 KB por pose
(1,8 MB só de tela de login) contra 39 KB aqui. Alfa não faz falta porque o
fundo da folha é chapado — o `.login` usa exatamente a mesma cor (`#02110E`,
medida na borda das poses) e uma máscara CSS desvanece a margem morta do quadro.

A hierarquia de estados está em `resolverPose()`, em `painel/src/paginas/Login.jsx`:

```
sucesso > erro > carregando > senha > digitando > seguindo > neutro
```

Ela existe para as animações não brigarem: mexer o mouse durante `senha` não faz
ele espiar, e nada no formulário muda o personagem durante `carregando`.

Para trocar uma pose, basta substituir o `.jpg` mantendo 300×400 — o cache do
nginx é de um dia com revalidação justamente para isso propagar.

**O que falta:** piscar. Exigiria um quadro de olhos fechados na mesma pose do
`neutro`, que a folha não tem. Reaproveitar o `carregando` não serve: ali a
cabeça está baixa, e o crossfade lê como aceno, não como piscada. Com o arquivo
`neutro-piscando.jpg` em mãos, é acrescentar a pose em `POSES` e um temporizador.

## O que ainda não existe

- **Blog/Artigos, Mídia e Integrações** — as três seções do plano original que
  ficaram para depois. As tabelas `media` e `config` já existem no schema.
- **Piscada do mascote** — depende de um quadro novo; veja a seção acima.
- **2FA** — a coluna `totp_secret` está no schema, o fluxo não foi escrito.
- **Links de WhatsApp e telefone do site** — continuam no `index.html`.
- **Cartões de serviço, passos do processo, lista de clientes e perguntas do
  FAQ** — idem; viram editáveis pelo caminho descrito acima.
- **Limpeza de dados antigos** — `pageview` cresce para sempre. Com o disco em
  89%, vale um `DELETE FROM pageview WHERE ts < now() - interval '18 months'`
  agendado antes que isso importe.
