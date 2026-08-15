-- Painel leaomartins.com.br — schema PostgreSQL 12
--
-- Tudo vive no schema `leao`, e nao no `public`: o servidor 45.234.69.132 hospeda
-- 15 sites e o `public` de um banco compartilhado e o lugar mais facil de colidir.
--
--   sudo -u postgres createdb leaomartins
--   sudo -u postgres psql -c "CREATE USER leao_painel WITH PASSWORD '...';"
--   sudo -u postgres psql -d leaomartins -f db/schema.sql
--   sudo -u postgres psql -d leaomartins -c "GRANT USAGE ON SCHEMA leao TO leao_painel;"
--   sudo -u postgres psql -d leaomartins -c "GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA leao TO leao_painel;"
--   sudo -u postgres psql -d leaomartins -c "GRANT USAGE ON ALL SEQUENCES IN SCHEMA leao TO leao_painel;"

CREATE SCHEMA IF NOT EXISTS leao;
SET search_path TO leao;

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()

-- ---------------------------------------------------------------- acesso

CREATE TABLE IF NOT EXISTS usuario (
  id              serial PRIMARY KEY,
  email           text NOT NULL UNIQUE,
  nome            text NOT NULL,
  senha_hash      text NOT NULL,           -- scrypt: sal:hash, ver api/src/lib/senha.js
  totp_secret     text,                    -- base32; NULL = 2FA desligado
  ativo           boolean NOT NULL DEFAULT true,
  criado_em       timestamptz NOT NULL DEFAULT now(),
  ultimo_login_em timestamptz
);

-- Sessao guarda o *hash* do token, nunca o token. Vazamento de banco nao vira
-- login: o cookie do navegador e a unica copia do valor original.
CREATE TABLE IF NOT EXISTS sessao (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id  integer NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  ip          inet,
  user_agent  text,
  criada_em   timestamptz NOT NULL DEFAULT now(),
  vista_em    timestamptz NOT NULL DEFAULT now(),
  expira_em   timestamptz NOT NULL,
  revogada_em timestamptz
);
CREATE INDEX IF NOT EXISTS sessao_usuario_idx ON sessao (usuario_id, expira_em DESC);

-- Toda tentativa de login, inclusive as que falharam — e a tela de Seguranca.
CREATE TABLE IF NOT EXISTS tentativa_login (
  id         bigserial PRIMARY KEY,
  ts         timestamptz NOT NULL DEFAULT now(),
  email      text,
  sucesso    boolean NOT NULL,
  motivo     text,
  ip         inet,
  user_agent text
);
CREATE INDEX IF NOT EXISTS tentativa_login_ts_idx ON tentativa_login (ts DESC);

-- ---------------------------------------------------------------- conteudo

-- Projetos do portfolio (#trabalhos do site).
CREATE TABLE IF NOT EXISTS projeto (
  id           serial PRIMARY KEY,
  slug         text NOT NULL UNIQUE,
  titulo       text NOT NULL,               -- a manchete do cartao (o <h3>)
  cliente      text,                        -- marca que aparece na capa (.cname)
  capa_sub     text,                        -- linha sob a marca: dominio ou contexto
  categoria    text,                        -- etiqueta acima do titulo (.case-tag)
  resumo       text,
  problema     text,
  solucao      text,
  resultado    text,                        -- o numero que converte; ver README
  tecnologias  text[] NOT NULL DEFAULT '{}',
  link         text,
  capa_media_id integer,
  status       text NOT NULL DEFAULT 'rascunho'
               CHECK (status IN ('rascunho','publicado','arquivado')),
  destaque     boolean NOT NULL DEFAULT false,
  ordem        integer NOT NULL DEFAULT 0,
  criado_em    timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS projeto_ordem_idx ON projeto (status, ordem);

-- Blocos de texto do site, endereçados pela mesma chave do data-cms no index.html.
-- Valor e jsonb porque um bloco pode ser string, lista de cards ou objeto.
CREATE TABLE IF NOT EXISTS conteudo (
  chave         text PRIMARY KEY,
  valor         jsonb NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por integer REFERENCES usuario(id)
);

CREATE TABLE IF NOT EXISTS media (
  id        serial PRIMARY KEY,
  nome      text NOT NULL,
  arquivo   text NOT NULL UNIQUE,           -- caminho relativo em /var/www/leaomartins/midia
  mime      text NOT NULL,
  bytes     bigint NOT NULL,
  largura   integer,
  altura    integer,
  alt       text,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS seo (
  pagina        text PRIMARY KEY,           -- '/' , '/blog/...' etc
  titulo        text,
  descricao     text,
  og_titulo     text,
  og_descricao  text,
  og_imagem     text,
  palavras      text[] NOT NULL DEFAULT '{}',
  noindex       boolean NOT NULL DEFAULT false,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

-- Historico de publicacao do index.html. Guarda o md5 para conferir com o que
-- esta no ar — o deploy antigo por rsync falhava em silencio (ver deploy/README).
CREATE TABLE IF NOT EXISTS publicacao (
  id         serial PRIMARY KEY,
  ts         timestamptz NOT NULL DEFAULT now(),
  usuario_id integer REFERENCES usuario(id),
  md5        text,
  bytes      integer,
  ok         boolean NOT NULL,
  erro       text
);

-- ---------------------------------------------------------------- leads

CREATE TABLE IF NOT EXISTS lead (
  id            serial PRIMARY KEY,
  nome          text,
  email         text,
  whatsapp      text,
  empresa       text,
  mensagem      text,
  origem        text NOT NULL DEFAULT 'formulario'
                CHECK (origem IN ('formulario','whatsapp','manual')),
  pagina        text,
  referrer      text,
  utm           jsonb NOT NULL DEFAULT '{}'::jsonb,
  status        text NOT NULL DEFAULT 'novo'
                CHECK (status IN ('novo','em_conversa','proposta','fechado','perdido')),
  criado_em     timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lead_status_idx ON lead (status, criado_em DESC);
CREATE INDEX IF NOT EXISTS lead_criado_idx ON lead (criado_em DESC);

CREATE TABLE IF NOT EXISTS lead_nota (
  id        serial PRIMARY KEY,
  lead_id   integer NOT NULL REFERENCES lead(id) ON DELETE CASCADE,
  texto     text NOT NULL,
  usuario_id integer REFERENCES usuario(id),
  criado_em timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- analytics

-- Nao existe IP nem User-Agent cru aqui. `visitante` e um hash com sal que gira
-- todo dia: da para contar visitante unico do dia, e nao da para reconstruir quem
-- e a pessoa nem cruzar entre dias. E o que mantem a coleta propria defensavel
-- sob a LGPD sem banner de cookie (nao ha cookie nem identificador persistente).
CREATE TABLE IF NOT EXISTS pageview (
  id         bigserial PRIMARY KEY,
  ts         timestamptz NOT NULL DEFAULT now(),
  caminho    text NOT NULL,
  referrer   text,
  origem     text,                          -- 'google' | 'whatsapp' | 'direto' | dominio
  utm        jsonb NOT NULL DEFAULT '{}'::jsonb,
  dispositivo text,                         -- celular | tablet | computador
  so         text,
  navegador  text,
  pais       text,
  uf         text,
  cidade     text,
  visitante  text NOT NULL,
  duracao_s  integer
);
CREATE INDEX IF NOT EXISTS pageview_ts_idx ON pageview (ts DESC);
CREATE INDEX IF NOT EXISTS pageview_caminho_idx ON pageview (caminho, ts DESC);
CREATE INDEX IF NOT EXISTS pageview_visitante_idx ON pageview (visitante, ts DESC);

-- Clique em CTA de WhatsApp, envio de formulario, abertura de FAQ.
CREATE TABLE IF NOT EXISTS evento (
  id        bigserial PRIMARY KEY,
  ts        timestamptz NOT NULL DEFAULT now(),
  tipo      text NOT NULL,                  -- whatsapp_clique | form_envio | faq_abre
  alvo      text,                           -- secao de origem do clique
  caminho   text,
  visitante text,
  meta      jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS evento_ts_idx ON evento (tipo, ts DESC);

-- Cache de geolocalizacao por prefixo /24. Evita 70 MB de base MaxMind num disco
-- que ja esta em 89%, e evita repetir consulta externa para o mesmo visitante.
CREATE TABLE IF NOT EXISTS geo_cache (
  prefixo    text PRIMARY KEY,
  pais       text,
  uf         text,
  cidade     text,
  criado_em  timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- operacao

CREATE TABLE IF NOT EXISTS config (
  chave         text PRIMARY KEY,
  valor         jsonb NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS log_atividade (
  id         bigserial PRIMARY KEY,
  ts         timestamptz NOT NULL DEFAULT now(),
  usuario_id integer REFERENCES usuario(id),
  acao       text NOT NULL,                 -- criou | editou | removeu | publicou | entrou
  entidade   text,
  entidade_id text,
  detalhe    jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip         inet
);
CREATE INDEX IF NOT EXISTS log_atividade_ts_idx ON log_atividade (ts DESC);

-- Cards de "Meu ecossistema": outros sistemas seus, com checagem de status.
CREATE TABLE IF NOT EXISTS ecossistema (
  id          serial PRIMARY KEY,
  nome        text NOT NULL,
  url         text NOT NULL,
  descricao   text,
  ordem       integer NOT NULL DEFAULT 0,
  ativo       boolean NOT NULL DEFAULT true,
  ultimo_status integer,                    -- codigo HTTP da ultima checagem
  ultimo_check timestamptz
);
