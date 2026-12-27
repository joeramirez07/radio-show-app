#!/usr/bin/env bash
# Sets up Diamond Radio SF on a new Ubuntu 24.04 server. Run as root:
#   bash setup.sh your-address.com
# The address must already point at this server. Safe to run again.
set -euo pipefail

DOMAIN="${1:-}"
REPO="${REPO:-https://github.com/joeramirez07/radio-show-app.git}"
APP=/opt/diamondradio
CERTS=/etc/diamondradio
cd /

if [[ $EUID -ne 0 ]]; then echo "Run this as root."; exit 1; fi
if [[ ! "$DOMAIN" =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]]; then
  echo "Add your web address, in small letters: bash setup.sh your-address.com"; exit 1
fi

echo "==> Installing Node.js, Caddy and git"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -yq curl git gnupg ufw caddy
if ! command -v node >/dev/null || (( $(node -p 'process.versions.node.split(".")[0]') < 20 )); then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -yq nodejs
fi

# Small servers need a little extra memory while building the website
if [[ ! -f /swapfile ]] && (( $(free -m | awk '/^Mem/{print $2}') < 1900 )); then
  fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q /swapfile /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "==> Getting the station from GitHub"
id diamondradio &>/dev/null || useradd --system --create-home --shell /usr/sbin/nologin diamondradio
if [[ ! -d $APP/.git ]]; then
  install -d -o diamondradio -g diamondradio $APP
  runuser -u diamondradio -- env HOME=/home/diamondradio git clone -q "$REPO" $APP
fi

ENV=$APP/backend/.env
if [[ ! -f $ENV ]]; then
  install -m 600 -o diamondradio -g diamondradio /dev/null $ENV
  cat > $ENV <<EOF
HOST=127.0.0.1
PORT=4000
SOURCE_PORT=8443
SOURCE_PASSWORD=$(openssl rand -hex 12)
ADMIN_PASSWORD=$(openssl rand -hex 12)
SOURCE_CERT=$CERTS/cert.pem
SOURCE_KEY=$CERTS/key.pem
EOF
fi

echo "==> Getting a security certificate for $DOMAIN"
cat > /etc/caddy/Caddyfile <<EOF
$DOMAIN {
	encode zstd gzip
	reverse_proxy 127.0.0.1:4000 {
		flush_interval -1
	}
}

www.$DOMAIN {
	redir https://$DOMAIN{uri}
}
EOF
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443 >/dev/null
ufw allow 8443/tcp >/dev/null
ufw --force enable >/dev/null
systemctl enable -q caddy
systemctl restart caddy

# Shares Caddy's certificate with the station, so butt's connection is encrypted too
install -d -m 750 -o root -g diamondradio $CERTS
cat > /usr/local/bin/diamondradio-cert <<EOF
#!/usr/bin/env bash
set -euo pipefail
found=\$(find /var/lib/caddy/.local/share/caddy/certificates -name '$DOMAIN.crt' -printf '%T@ %p\n' 2>/dev/null | sort -rn | head -1 | cut -d' ' -f2-)
[[ -n "\$found" ]] || exit 1
cmp -s "\$found" $CERTS/cert.pem && exit 0
install -m 640 -o root -g diamondradio "\${found%.crt}.key" $CERTS/key.pem
install -m 640 -o root -g diamondradio "\$found" $CERTS/cert.pem
EOF
chmod 755 /usr/local/bin/diamondradio-cert
for _ in $(seq 60); do diamondradio-cert && break; sleep 2; done
if [[ ! -f $CERTS/cert.pem ]]; then
  echo
  echo "No certificate yet. Check that $DOMAIN points at this server, wait a few"
  echo "minutes, then run this again. Details: journalctl -u caddy -n 30"
  exit 1
fi

cat > /usr/local/bin/diamondradio-update <<EOF
#!/usr/bin/env bash
# Gets the newest version from GitHub. Takes the station off air for a moment.
set -euo pipefail
cd $APP
run() { runuser -u diamondradio -- env HOME=/home/diamondradio "\$@"; }
run git pull -q --ff-only
run npm ci --omit=dev --no-audit --no-fund
run npm --prefix frontend ci --no-audit --no-fund
run npm --prefix frontend run build
systemctl restart diamondradio
echo "Diamond Radio SF is up to date."
EOF
chmod 755 /usr/local/bin/diamondradio-update

cat > /etc/systemd/system/diamondradio.service <<EOF
[Unit]
Description=Diamond Radio SF
After=network-online.target
Wants=network-online.target

[Service]
User=diamondradio
WorkingDirectory=$APP
ExecStart=$(command -v node) backend/server.js
Restart=always
RestartSec=2
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF
cat > /etc/systemd/system/diamondradio-cert.service <<EOF
[Unit]
Description=Share the renewed certificate with Diamond Radio SF

[Service]
Type=oneshot
ExecStart=/usr/local/bin/diamondradio-cert
EOF
cat > /etc/systemd/system/diamondradio-cert.timer <<EOF
[Unit]
Description=Check for a renewed certificate every day

[Timer]
OnCalendar=daily
Persistent=true

[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload
systemctl enable -q diamondradio
systemctl enable -q --now diamondradio-cert.timer

echo "==> Building the website"
diamondradio-update

get() { grep "^$1=" $ENV | cut -d= -f2-; }
cat <<EOF

============================================================
  DIAMOND RADIO SF IS ONLINE

  Website:  https://$DOMAIN
  Admin:    https://$DOMAIN/admin
  Admin password:  $(get ADMIN_PASSWORD)

  butt settings (Settings > Main > Server > Add):
    Type:        Icecast, with "Use SSL/TLS" ticked
    Address:     $DOMAIN
    Port:        8443
    Password:    $(get SOURCE_PASSWORD)
    Mountpoint:  live
    User:        source

  Keep these passwords private. To see them again: cat $ENV
  To get new changes from GitHub: diamondradio-update
============================================================
EOF
