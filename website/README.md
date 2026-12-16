# CryptoSync website

Static project website in English and German. No cookies, no analytics, no external fonts or scripts.

```
website/
├── config.json        domain, repo links, optional imprint/privacy links
├── src/template.html  page layout (one template for all languages)
├── src/strings.json   texts per language (en, de)
└── build.py           renders public/index.html and public/de/index.html
```

Build locally (Python 3, standard library only):

```bash
python3 website/build.py
open website/public/index.html
```

## Deployment as a container

The site runs as a small nginx container (`nginxinc/nginx-unprivileged`, no root, read-only file system) behind Cloudflare Tunnel, which also provides TLS. Download links point to the GitLab releases.

```
website/
├── Dockerfile    builds the pages and copies them into nginx
├── nginx.conf    security headers (strict CSP), caching, /healthz, no access log
└── compose.yaml  service definition for the server
```

The `website:image` CI job builds the image on changes to `website/` on the default branch and pushes it to the project's Container Registry as `registry.gitlab.com/powertothepeople/cryptosync-app/website:latest` (plus a tag per commit).

### On the server

1. Log in to the registry once (a [deploy token](https://docs.gitlab.com/user/project/deploy_tokens/) with `read_registry` is enough; not needed while the project is public):

   ```bash
   docker login registry.gitlab.com
   ```

2. Copy `website/compose.yaml` to the server and start it:

   ```bash
   docker compose up -d
   curl -s http://127.0.0.1:8088/healthz   # ok
   ```

3. In Cloudflare Zero Trust, add a public hostname to your tunnel: `cryptosync.torstenalbrecht.com` → `http://localhost:8088`. Cloudflare creates the DNS record; delete any existing `cryptosync` record (e.g. an old CNAME to GitLab Pages) first.

Update after a new build: `docker compose pull && docker compose up -d`.

### Without the registry: build from a clone

```bash
git clone https://gitlab.com/powertothepeople/cryptosync-app.git
cd cryptosync-app/website
docker compose up -d --build
```

Update: `git pull && docker compose up -d --build`.

### Build locally

```bash
docker build -f website/Dockerfile -t cryptosync-website .
docker run --rm -p 8088:8080 cryptosync-website
```

### Legal pages

If the site needs an imprint (Impressum) or privacy policy, set `imprint_url` / `privacy_url` in `config.json`; the links then appear in the footer.
