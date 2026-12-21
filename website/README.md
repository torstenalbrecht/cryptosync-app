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

The `website:image` CI job builds the image on changes to `website/` on the default branch and pushes it to the project's Container Registry as `registry.gitlab.com/privacy-and-activism/cryptosync-app/website:latest` (plus a tag per commit).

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

3. In Cloudflare Zero Trust, add a public hostname to your tunnel: `cryptosync.org` → `http://localhost:8088` (the domain must be a zone in your Cloudflare account). Cloudflare creates the DNS record; delete any existing record for the same name first. The sync API runs separately at `api.cryptosync.org` (see the cryptosync-api repository).

Update after a new build: `docker compose pull && docker compose up -d`.

### Without the registry: build from a clone

```bash
git clone https://gitlab.com/privacy-and-activism/cryptosync-app.git
cd cryptosync-app/website
docker compose up -d --build
```

Update: `git pull && docker compose up -d --build`.

### Build locally

```bash
docker build -f website/Dockerfile -t cryptosync-website .
docker run --rm -p 8088:8080 cryptosync-website
```

### Subpages: help and privacy

`/help/` and `/privacy/` (German: `/de/help/`, `/de/privacy/`) are written as HTML fragments in `src/pages/<name>.<lang>.html`. `build.py` wraps them in `src/subpage.html` and reuses the head, navigation and footer of `src/template.html` (everything before `<!-- subpage:start -->` and after `<!-- subpage:end -->`). Titles and meta descriptions are `page_<name>_title` / `page_<name>_meta` in `strings.json`. Placeholders such as `{{issues}}`, `{{home}}` or `{{email_item}}` work in the fragments too.

### Legal pages and contact

- `contact_name` and `support_email` in `config.json` appear on the help and privacy pages. The e-mail address is optional: leave it empty to show only the issue tracker.
- The footer always links to the privacy policy: the own `/privacy/` page, or `privacy_url` if set.
- If the site needs an imprint (Impressum), set `imprint_url`; the link then appears in the footer.
