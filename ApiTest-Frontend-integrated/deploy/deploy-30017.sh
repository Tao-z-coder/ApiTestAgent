#!/usr/bin/env bash
set -euo pipefail
project_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$project_dir"
npm run build
release_id="$(date +%Y%m%d-%H%M%S)-$(git rev-parse --short HEAD)"
release_dir="/var/www/apitest-integrated/releases/$release_id"
previous_release=$(readlink /var/www/apitest-integrated/current || true)
install -d -m 755 "$release_dir"
cp -a dist-integrated/. "$release_dir/"
chmod -R a+rX "$release_dir"
install -m 644 deploy/nginx-30017.conf /etc/nginx/sites-available/apitest-integrated-30017
ln -sfn /etc/nginx/sites-available/apitest-integrated-30017 /etc/nginx/sites-enabled/apitest-integrated-30017
if ! nginx -t; then
  rm -f /etc/nginx/sites-enabled/apitest-integrated-30017
  exit 1
fi
ln -sfn "$release_dir" /var/www/apitest-integrated/current
systemctl reload nginx
printf 'Deployed: %s\nPrevious release: %s\n' "$release_dir" "${previous_release:-none}"
curl --fail --silent --output /dev/null http://127.0.0.1:30017/professional
curl --fail --silent --output /dev/null http://127.0.0.1:30017/api/projects
curl --fail --silent --output /dev/null http://127.0.0.1:30002/
