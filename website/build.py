#!/usr/bin/env python3
"""Builds the CryptoSync website (English and German) into website/public.

Usage: python3 website/build.py
Settings: website/config.json (site_url, repo links, support e-mail, imprint/privacy links). SITE_URL in
the environment overrides site_url. Uses only the Python standard library.

Pages:
  /             landing page (src/template.html)
  /help/        help and support (src/pages/help.<lang>.html)
  /privacy/     privacy policy (src/pages/privacy.<lang>.html)
Subpages reuse the head, navigation and footer of src/template.html (everything before the
<!-- subpage:start --> marker and after the <!-- subpage:end --> marker) and wrap their content in
src/subpage.html. German pages live under /de/.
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
subpage_wrapper = (HERE / 'src' / 'subpage.html').read_text()

START, END = '<!-- subpage:start -->', '<!-- subpage:end -->'
assert START in template and END in template, 'subpage markers missing in template.html'
sub_head, sub_foot = template.split(START)[0], template.split(END)[1]

LANGS = {
    'en': {'dir': '', 'lang_root': '', 'other': 'de'},
    'de': {'dir': 'de', 'lang_root': 'de/', 'other': 'en'},
}
# name -> keys in strings.json for <title> and meta description
SUBPAGES = {
    'help': ('page_help_title', 'page_help_meta'),
    'privacy': ('page_privacy_title', 'page_privacy_meta'),
}


def legal_links(t, home):
    links = []
    if config.get('imprint_url'):
        links.append(f'<a href="{html.escape(config["imprint_url"])}">{html.escape(t["imprint"])}</a>')
    privacy = config.get('privacy_url') or f'{home}privacy/'
    links.append(f'<a href="{html.escape(privacy)}">{html.escape(t["privacy_policy"])}</a>')
    return '\n      '.join(links)


def values_for(lang, path):
    """Placeholder values for a page of `lang` at `path` ('' for the landing page, else e.g. 'help/')."""
    page, t = LANGS[lang], strings[lang]
    depth = (1 if page['dir'] else 0) + path.count('/')
    root = '../' * depth  # relative path to the site root
    home = '../' * path.count('/')  # relative path to this language's landing page
    email = config.get('support_email', '')
    values = {k: html.escape(v, quote=True) for k, v in t.items()}
    values.update(
        lang=lang,
        root=root,
        home=home,
        path=path,
        lang_root=page['lang_root'],
        other_lang=page['other'],
        other_lang_href=f"{root}{LANGS[page['other']]['lang_root']}{path}",
        base=site_url,
        app_repo=config['app_repo'],
        api_repo=config['api_repo'],
        issues=f"{config['app_repo']}/-/issues",
        releases=f"{config['app_repo']}/-/releases",
        # Stable links to the newest release's packages (created by scripts/gitlab-release.py)
        dl_chromium=f"{config['app_repo']}/-/releases/permalink/latest/downloads/cryptosync_chromium.zip",
        dl_firefox=f"{config['app_repo']}/-/releases/permalink/latest/downloads/cryptosync_firefox.xpi",
        dl_android=f"{config['app_repo']}/-/releases/permalink/latest/downloads/cryptosync_android.apk",
        legal_links=legal_links(t, home),
        contact_name=html.escape(config.get('contact_name', '')),
        # Optional e-mail contact: rendered only if support_email is set in config.json
        email_item=(f'<li>{html.escape(t["contact_email_label"])} <a href="mailto:{html.escape(email)}">'
                    f'{html.escape(email)}</a></li>') if email else '',
        email_suffix=f', <a href="mailto:{html.escape(email)}">{html.escape(email)}</a>' if email else '',
    )
    return values


def fill(text, values):
    out = re.sub(r'\{\{(\w+)\}\}', lambda m: values[m.group(1)], text)
    if not site_url:
        # Without a known domain, drop the absolute hreflang links rather than emit broken ones
        out = re.sub(r'<link rel="alternate" hreflang="\w+" href="/[^"]*">\n', '', out)
        out = re.sub(r'<link rel="canonical" href="/[^"]*">\n', '', out)
    missing = re.findall(r'\{\{\w+\}\}', out)
    assert not missing, missing
    return out


def write(rel, text):
    target = OUT / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text)
    return target


def render_landing(lang):
    out = fill(template.replace(START, '').replace(END, ''), values_for(lang, ''))
    return write(pathlib.Path(LANGS[lang]['dir']) / 'index.html', out)


def render_subpage(lang, name):
    path = f'{name}/'
    values = values_for(lang, path)
    title_key, meta_key = SUBPAGES[name]
    values['title'] = values[title_key]
    values['meta_description'] = values[meta_key]
    content = (HERE / 'src' / 'pages' / f'{name}.{lang}.html').read_text()
    page = sub_head + subpage_wrapper.replace('{{content}}', content) + sub_foot
    return write(pathlib.Path(LANGS[lang]['dir']) / name / 'index.html', fill(page, values))


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    for lang in LANGS:
        print('built', render_landing(lang).relative_to(ROOT))
        for name in SUBPAGES:
            print('built', render_subpage(lang, name).relative_to(ROOT))
    shutil.copy(HERE / 'src' / 'copy.js', OUT / 'copy.js')
    shutil.copy(ROOT / 'res' / 'branding' / 'icon.svg', OUT / 'icon.svg')
    shutil.copy(ROOT / 'res' / 'android' / 'res' / 'android' / 'mipmap-xxxhdpi' / 'ic_launcher.png', OUT / 'icon-192.png')


if __name__ == '__main__':
    main()
