#!/usr/bin/env python3
"""Builds the CryptoSync website (English and German) into website/public.

Usage: python3 website/build.py
Settings: website/config.json (site_url, repo links, imprint/privacy links). SITE_URL in the
environment overrides site_url. Uses only the Python standard library.
"""
import html
import json
import os
import pathlib
import re
import shutil

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = HERE / 'public'

config = json.loads((HERE / 'config.json').read_text())
site_url = (os.environ.get('SITE_URL') or config['site_url']).rstrip('/')
strings = json.loads((HERE / 'src' / 'strings.json').read_text())
template = (HERE / 'src' / 'template.html').read_text()

PAGES = {
    'en': {'dir': '', 'root': '', 'lang_root': '', 'other': 'de', 'other_href': 'de/'},
    'de': {'dir': 'de', 'root': '../', 'lang_root': 'de/', 'other': 'en', 'other_href': '../'},
}


def legal_links(t):
    links = []
    if config.get('imprint_url'):
        links.append(f'<a href="{html.escape(config["imprint_url"])}">{html.escape(t["imprint"])}</a>')
    if config.get('privacy_url'):
        links.append(f'<a href="{html.escape(config["privacy_url"])}">{html.escape(t["privacy_policy"])}</a>')
    return '\n      '.join(links)


def render(lang):
    page, t = PAGES[lang], strings[lang]
    values = {k: html.escape(v, quote=True) for k, v in t.items()}
    values.update(
        lang=lang,
        root=page['root'],
        lang_root=page['lang_root'],
        other_lang=page['other'],
        other_lang_href=page['other_href'],
        base=site_url,
        app_repo=config['app_repo'],
        api_repo=config['api_repo'],
        releases=f"{config['app_repo']}/-/releases",
        # Stable links to the newest release's packages (created by scripts/gitlab-release.py)
        dl_chromium=f"{config['app_repo']}/-/releases/permalink/latest/downloads/cryptosync_chromium.zip",
        dl_firefox=f"{config['app_repo']}/-/releases/permalink/latest/downloads/cryptosync_firefox.xpi",
        legal_links=legal_links(t),
    )
    out = re.sub(r'\{\{(\w+)\}\}', lambda m: values[m.group(1)], template)
    if not site_url:
        # Without a known domain, drop the absolute hreflang links rather than emit broken ones
        out = re.sub(r'<link rel="alternate" hreflang="\w+" href="/[^"]*">\n', '', out)
        out = re.sub(r'<link rel="canonical" href="/[^"]*">\n', '', out)
    missing = re.findall(r'\{\{\w+\}\}', out)
    assert not missing, missing
    target = OUT / page['dir'] / 'index.html'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(out)
    return target


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    for lang in PAGES:
        print('built', render(lang).relative_to(ROOT))
    shutil.copy(ROOT / 'res' / 'branding' / 'icon.svg', OUT / 'icon.svg')
    shutil.copy(ROOT / 'res' / 'android' / 'res' / 'android' / 'mipmap-xxxhdpi' / 'ic_launcher.png', OUT / 'icon-192.png')
    # Custom domain for GitLab Pages / other static hosts
    if site_url:
        (OUT / 'CNAME').write_text(re.sub(r'^https?://', '', site_url) + '\n')


if __name__ == '__main__':
    main()
