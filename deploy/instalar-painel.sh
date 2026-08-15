#!/usr/bin/env bash
#
# Instalação do painel no servidor. Roda uma vez, com sudo:
#
#     sudo bash ~/leao-painel-stage/deploy/instalar-painel.sh
#
# Espera o conteúdo já preparado em ~/leao-painel-stage (api com node_modules,
# painel-dist, template e deploy). Pode ser executado de novo: cada passo checa
# o que já existe antes de agir.
#
# O que ele NÃO faz de propósito: criar o usuário do painel (a senha é digitada
# no terminal, no passo final impresso no fim) e mexer em qualquer um dos outros
# 15 sites — o único vhost existente que ele toca é o de leaomartins.com.br, e
# com backup datado antes.

set -euo pipefail

ORIGEM="${ORIGEM:-/home/link/leao-painel-stage}"
DESTINO=/opt/leao-painel
DOCROOT_PAINEL=/var/www/painel-leaomartins
DOCROOT_SITE=/var/www/leaomartins
DOMINIO=painel.leaomartins.com.br
CARIMBO=$(date +%F-%H%M%S)

[[ $EUID -eq 0 ]] || { echo "Rode com sudo."; exit 1; }
[[ -d $ORIGEM ]]  || { echo "Não encontrei $ORIGEM."; exit 1; }

passo () { printf '\n\033[1;32m==> %s\033[0m\n' "$1"; }

# ---------------------------------------------------------------- 1. banco

passo "Banco de dados"
if sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='leaomartins'" | grep -q 1; then
  echo "  banco leaomartins já existe — mantendo"
  SENHA_BD=$(grep -oP '(?<=leao_painel:)[^@]+' "$DESTINO/api/.env" 2>/dev/null || true)
  [[ -n ${SENHA_BD:-} ]] || { echo "  ERRO: banco existe mas não achei a senha em $DESTINO/api/.env"; exit 1; }
else
  SENHA_BD=$(openssl rand -base64 24 | tr -d '/+=')
  sudo -u postgres createdb leaomartins
  # Aspas simples na senha e escape: a senha vem de base64 filtrado, mas o
  # formato do comando é o que impede surpresa se isso mudar.
  sudo -u postgres psql -v ON_ERROR_STOP=1 -c \
    "CREATE ROLE leao_painel WITH LOGIN PASSWORD '${SENHA_BD}';"
  echo "  banco e usuário criados"
fi

sudo -u postgres psql -v ON_ERROR_STOP=1 -d leaomartins -f "$ORIGEM/deploy/schema.sql" > /dev/null
sudo -u postgres psql -v ON_ERROR_STOP=1 -d leaomartins <<SQL > /dev/null
GRANT USAGE ON SCHEMA leao TO leao_painel;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA leao TO leao_painel;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA leao TO leao_painel;
-- Tabela criada depois desta instalação já nasce com a permissão certa.
ALTER DEFAULT PRIVILEGES IN SCHEMA leao
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO leao_painel;
ALTER DEFAULT PRIVILEGES IN SCHEMA leao
  GRANT USAGE, SELECT ON SEQUENCES TO leao_painel;
SQL
echo "  schema aplicado"

# ------------------------------------------------------------ 2. codigo

passo "Código da API em $DESTINO"
mkdir -p "$DESTINO"
rm -rf "$DESTINO/api.anterior"
[[ -d $DESTINO/api ]] && mv "$DESTINO/api" "$DESTINO/api.anterior"
cp -r "$ORIGEM/api" "$DESTINO/api"
mkdir -p "$DESTINO/template"
cp "$ORIGEM/template/index.html" "$DESTINO/template/index.html"

if [[ -f $DESTINO/api.anterior/.env ]]; then
  cp "$DESTINO/api.anterior/.env" "$DESTINO/api/.env"
  echo "  .env anterior preservado"
else
  cat > "$DESTINO/api/.env" <<ENV
PORTA=4010
HOST=127.0.0.1
NODE_ENV=production
DATABASE_URL=postgres://leao_painel:${SENHA_BD}@127.0.0.1:5432/leaomartins
SAL_VISITANTE=$(openssl rand -hex 32)
ORIGEM_SITE=https://leaomartins.com.br
ORIGEM_PAINEL=https://${DOMINIO}
DOCROOT=${DOCROOT_SITE}
TEMPLATE=${DESTINO}/template/index.html
GEO_URL=http://ip-api.com/json/{ip}?fields=status,country,regionName,city&lang=pt-BR
ENV
  echo "  .env novo criado"
fi

# O .env carrega a senha do banco e o sal da medição: 600, e dono link, que é
# quem o systemd usa para rodar o serviço.
chown -R link:link "$DESTINO"
chmod 600 "$DESTINO/api/.env"

# --------------------------------------------------------- 3. painel (SPA)

passo "Painel em $DOCROOT_PAINEL"
mkdir -p "$DOCROOT_PAINEL"
rm -rf "${DOCROOT_PAINEL:?}/assets"
cp -r "$ORIGEM/painel-dist/." "$DOCROOT_PAINEL/"
# O nginx roda como www-data: arquivo que ele não consegue ler vira 403, o mesmo
# tropeço que o deploy do site já documentava.
chown -R link:link "$DOCROOT_PAINEL"
chmod -R a+rX "$DOCROOT_PAINEL"

# ------------------------------------------------------------ 4. systemd

passo "Serviço systemd"
cp "$ORIGEM/deploy/leao-painel.service" /etc/systemd/system/leao-painel.service
systemctl daemon-reload
systemctl enable leao-painel > /dev/null
systemctl restart leao-painel
sleep 3
if ! systemctl is-active --quiet leao-painel; then
  echo "  ERRO: o serviço não subiu. Log:"
  journalctl -u leao-painel -n 30 --no-pager
  exit 1
fi
curl -fsS http://127.0.0.1:4010/saude > /dev/null && echo "  API respondendo em 127.0.0.1:4010"

# -------------------------------------------------------------- 5. nginx

passo "nginx — vhost do painel (HTTP, para o certbot)"
if [[ ! -f /etc/letsencrypt/live/$DOMINIO/fullchain.pem ]]; then
  cat > /etc/nginx/sites-available/$DOMINIO <<CONF
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMINIO};
    root ${DOCROOT_PAINEL};
    location / { try_files \$uri \$uri/ /index.html; }
}
CONF
  ln -sf /etc/nginx/sites-available/$DOMINIO /etc/nginx/sites-enabled/
  nginx -t
  systemctl reload nginx

  passo "Certificado"
  certbot --nginx -d "$DOMINIO" --non-interactive --agree-tos \
    -m leao@linksti.com.br --redirect
else
  echo "  certificado já existe — pulando o certbot"
fi

passo "nginx — vhost final do painel"
cp "$ORIGEM/deploy/nginx-painel.leaomartins.com.br.conf" /etc/nginx/sites-available/$DOMINIO
nginx -t
systemctl reload nginx

passo "nginx — vhost do site (passa a repassar /c e /f/)"
cp /etc/nginx/sites-available/leaomartins.com.br "/root/vhost-leaomartins-${CARIMBO}.bak"
echo "  backup em /root/vhost-leaomartins-${CARIMBO}.bak"
cp "$ORIGEM/deploy/nginx-leaomartins.com.br.conf" /etc/nginx/sites-available/leaomartins.com.br
# nginx -t valida os 16 sites de uma vez. Se falhar, volta o backup e para aqui,
# em vez de recarregar uma configuração quebrada por cima de tudo.
if ! nginx -t; then
  cp "/root/vhost-leaomartins-${CARIMBO}.bak" /etc/nginx/sites-available/leaomartins.com.br
  echo "  ERRO: configuração inválida. Backup restaurado, nginx não recarregado."
  exit 1
fi
systemctl reload nginx

passo "Pronto"
cat <<FIM

Falta um passo, que precisa do seu teclado (a senha não pode vir de script):

    cd ${DESTINO}/api && sudo -u link npm run criar-usuario -- leao@linksti.com.br "Leão Martins"

Depois: https://${DOMINIO}

Conferir:  systemctl status leao-painel
Log:       journalctl -u leao-painel -f
FIM
