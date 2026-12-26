#!/bin/sh
# Puts a new build of the site live: a .tar.gz of site/.output on stdin.
# It is the only command that the key of GitHub Actions can run on the server.
set -e
cd ~/site
rm -rf new
mkdir -p new output
tar xzf - -C new
test -f new/server/index.mjs

docker compose stop site
rm -rf old
mv output old
mv new output
docker compose up -d --force-recreate site

for _ in $(seq 30); do
  sleep 2
  # A docs page, because it needs the database file that the site writes on its first start.
  if docker compose exec -T site wget -q -O /dev/null http://localhost:3000/docs/install; then
    echo 'The new version is live'
    exit 0
  fi
done

docker compose logs site --tail 30
echo 'The new version does not answer, going back to the previous one'
docker compose stop site
rm -rf failed
mv output failed
mv old output
docker compose up -d --force-recreate site
exit 1
