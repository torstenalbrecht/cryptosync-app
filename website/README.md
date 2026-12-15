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

## Deployment with GitLab Pages

The `pages` job in `.gitlab-ci.yml` builds and publishes the site whenever `website/` changes on the default branch. It is served at https://cryptosync.torstenalbrecht.com (custom domain) and at `https://torstenalbrecht.gitlab.io/apps/cryptosync-app/`.

### Custom domain

1. Set `site_url` in `config.json` (e.g. `https://cryptosync.example.org`) and push.
2. In GitLab: **Deploy → Pages → Domains & settings → New domain**, enter the domain, keep *Automatic certificate management using Let's Encrypt* enabled.
3. Add the DNS records GitLab shows:

   | Domain type | Record | Value |
   | --- | --- | --- |
   | Subdomain (`cryptosync.example.org`) | `CNAME` | `torstenalbrecht.gitlab.io` |
   | Root domain (`example.org`) | `A` / `AAAA` | `35.185.44.232` / `2600:1901:0:7b8a::` |
   | Both | `TXT` on `_gitlab-pages-verification-code.<domain>` | the verification code from GitLab |

4. Click **Verify** in GitLab. The TLS certificate is issued automatically a few minutes later. Leave the TXT record in place; GitLab re-verifies the domain periodically.

If the domain is on Cloudflare, set the records to *DNS only* (grey cloud) so that GitLab can issue the certificate.

### Legal pages

If the site needs an imprint (Impressum) or privacy policy, set `imprint_url` / `privacy_url` in `config.json`; the links then appear in the footer.

### Self-hosting instead

`website/public` is plain static HTML: copy it to any web server (nginx, Caddy, a container behind your Cloudflare Tunnel).
