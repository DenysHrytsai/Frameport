# The site on a server

One Ubuntu 24.04 server runs three containers from `compose.yaml`: Caddy with an HTTPS certificate, the built site and PostgreSQL. 1 GB of memory is enough, with the swap that `cloud-init.yaml` adds. Ports 22, 80 and 443 have to be open.

## First time

1. Create the server with `cloud-init.yaml` as its custom data and `frameport` as the user, and point a domain at it.
2. Copy `compose.yaml` and `Caddyfile` to `~/site` on the server. Copy `.env.example` there as `.env` and fill it in.
3. Add `https://<domain>/auth/<provider>` as a callback URL in every OAuth app.
4. Put the domain in `ui/site.ts` and `manifest.json`.
5. Follow the steps for a new version below.
6. Create the tables through an SSH tunnel. Open it with `ssh -L 15432:127.0.0.1:5432 frameport@<domain>`, then run `npm run db:migrate` in `site` with `NUXT_DATABASE_URL` set to `postgres://frameport:<DB_PASSWORD>@127.0.0.1:15432/frameport`.

## New version

1. Run `npm run build` in the root folder, so that the site offers the new plugin.
2. Run `npm run build` in `site` and copy `site/.output` to `~/site/output` on the server.
3. Run `docker compose up -d --force-recreate site` in `~/site`.

If the database schema changed, run the migrations as well.

## Backups

This line in the `crontab -e` of the server dumps the database every night and keeps the last two dumps:

```
15 3 * * * cd ~/site && mkdir -p ~/backup && docker compose exec -T db pg_dump -U frameport -Fc frameport > ~/backup/tmp && { mv -f ~/backup/last.dump ~/backup/previous.dump; mv ~/backup/tmp ~/backup/last.dump; }
```

The dumps stay on the same server, so copy one elsewhere from time to time. To restore one: `docker compose exec -T db pg_restore -U frameport -d frameport --clean --if-exists < ~/backup/last.dump`.
