# The site on a server

One Ubuntu 24.04 server runs three containers from `compose.yaml`: Caddy with an HTTPS certificate, the built site and PostgreSQL. 1 GB of memory is enough, with the swap that `cloud-init.yaml` adds. Ports 22, 80 and 443 have to be open.

## First time

1. Create the server with `cloud-init.yaml` as its custom data and `frameport` as the user, and point a domain at it.
2. Copy `compose.yaml` and `Caddyfile` to `~/site` on the server. Copy `.env.example` there as `.env` and fill it in.
3. Add `https://<domain>/auth/<provider>` as a callback URL in every OAuth app.
4. Put the domain in `ui/site.ts` and `manifest.json`.
5. Put the first version there as described below, then run `docker compose up -d` in `~/site`.
6. Create the tables through an SSH tunnel. Open it with `ssh -L 15432:127.0.0.1:5432 frameport@<domain>`, then run `npm run db:migrate` in `site` with `NUXT_DATABASE_URL` set to `postgres://frameport:<DB_PASSWORD>@127.0.0.1:15432/frameport`.

## New version

A push to `main` that passes the checks goes live by itself: the `deploy` job in `.github/workflows/ci.yml` builds the plugin and the site and sends the result to `update.sh` on the server. If the new version doesn't answer, the script brings the previous one back.

It needs this once:

1. Copy `update.sh` to `~/site` on the server and make it executable.
2. Make a key for GitHub: `ssh-keygen -t ed25519 -N "" -f frameport-github`. Add its public half to `~/.ssh/authorized_keys` on the server with `restrict,command="/home/frameport/site/update.sh"` in front, so that it can do nothing else.
3. Save the private half as the repository secret `DEPLOY_KEY`.
4. Put the address of the server and its host key (`/etc/ssh/ssh_host_ed25519_key.pub`) in the `deploy` job.

By hand: run `npm run build` in the root folder and in `site`, then `tar czf - -C site/.output . | ssh frameport@<domain> site/update.sh`.

Changes to `compose.yaml`, `Caddyfile` and `update.sh` itself have to be copied to the server by hand. If the database schema changed, run the migrations as well.

## Backups

This line in the `crontab -e` of the server dumps the database every night and keeps the last two dumps:

```
15 3 * * * cd ~/site && mkdir -p ~/backup && docker compose exec -T db pg_dump -U frameport -Fc frameport > ~/backup/tmp && { mv -f ~/backup/last.dump ~/backup/previous.dump; mv ~/backup/tmp ~/backup/last.dump; }
```

The dumps stay on the same server, so copy one elsewhere from time to time. To restore one: `docker compose exec -T db pg_restore -U frameport -d frameport --clean --if-exists < ~/backup/last.dump`.
