#!/usr/bin/env python3
"""Publishes a CryptoSync release on GitLab (run by the `release` CI job on version tags).

1. Checks that the tag (vX.Y.Z) matches the version in package.json.
2. Uploads the packages from dist/ to the project's Generic Package Registry (kept permanently,
   unlike job artifacts).
3. Creates the GitLab release with the CHANGELOG section of this version and download links.
   Stable links to the latest release:
   <project>/-/releases/permalink/latest/downloads/cryptosync_chromium.zip (and _firefox.xpi, _android.apk).
   If the release already exists, missing download links are added to it.

Uses only the Python standard library and the CI job token.
"""
import glob
import json
import os
import pathlib
import re
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent

PLATFORMS = {
    # platform: (glob in dist/, stable asset name)
    'chromium': ('dist/cryptosync_*_chromium.zip', 'cryptosync_chromium.zip'),
    'firefox': ('dist/cryptosync_*_firefox.xpi', 'cryptosync_firefox.xpi'),
    'android': ('dist/cryptosync_*_android.apk', 'cryptosync_android.apk'),
}
LABELS = {
    'chromium': 'Chrome, Edge, Brave (Manifest V3)',
    'firefox': 'Firefox 140+',
    'android': 'Android 8+ (APK)',
}


def env(name):
    value = os.environ.get(name)
    if not value:
        sys.exit(f'{name} is not set')
    return value


def request(method, url, token, data=None, content_type=None):
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header('JOB-TOKEN', token)
    if content_type:
        req.add_header('Content-Type', content_type)
    try:
        # The address is built from the CI_* variables of GitLab
        # nosemgrep: dynamic-urllib-use-detected
        with urllib.request.urlopen(req) as res:
            body = res.read()
            return res.status, json.loads(body) if body.strip().startswith(b'{') else body
    except urllib.error.HTTPError as err:
        return err.code, err.read().decode(errors='replace')


def changelog_section(version):
    text = (ROOT / 'CHANGELOG.md').read_text()
    match = re.search(rf'^## CryptoSync v{re.escape(version)}\n(.*?)(?=^## |\Z)', text, re.S | re.M)
    if not match:
        return f'CryptoSync {version}'
    section = match.group(1)
    # Drop the hint that introduces the upstream entries
    section = section.split('The entries below are from the original xBrowserSync project.')[0]
    return section.strip()


def main():
    tag = env('CI_COMMIT_TAG')
    api = env('CI_API_V4_URL')
    project = env('CI_PROJECT_ID')
    project_url = env('CI_PROJECT_URL')
    token = env('CI_JOB_TOKEN')

    if not re.fullmatch(r'v\d+\.\d+\.\d+', tag):
        sys.exit(f'Tag {tag} is not a release tag (vX.Y.Z)')
    version = tag[1:]
    package_version = json.loads((ROOT / 'package.json').read_text())['version']
    if package_version != version:
        sys.exit(f'Tag {tag} does not match package.json version {package_version}')

    links = []
    for platform, (pattern, stable_name) in PLATFORMS.items():
        files = glob.glob(str(ROOT / pattern))
        if len(files) != 1:
            sys.exit(f'Expected one {platform} package matching {pattern}, found {files}')
        ext = pathlib.Path(files[0]).suffix
        file_name = f'cryptosync_{version}_{platform}{ext}'
        package_url = f'{api}/projects/{project}/packages/generic/cryptosync/{version}/{file_name}'
        status, body = request('PUT', package_url, token, pathlib.Path(files[0]).read_bytes(), 'application/octet-stream')
        if status == 403:
            sys.exit(f'Upload of {file_name} was refused (403). Enable the package registry: '
                     'Settings > General > Visibility, project features, permissions > Package registry')
        if status not in (200, 201):
            sys.exit(f'Upload of {file_name} failed ({status}): {body}')
        print(f'Uploaded {file_name}')
        links.append({
            'name': f'{LABELS[platform]}: {file_name}',
            'url': package_url,
            'link_type': 'package',
            'direct_asset_path': f'/{stable_name}',
        })

    release = {
        'name': f'CryptoSync {version}',
        'tag_name': tag,
        'description': changelog_section(version)
        + f'\n\n**Downloads:** see the assets below. Installation: {project_url}#getting-started',
        'assets': {'links': links},
    }
    status, body = request('POST', f'{api}/projects/{project}/releases', token, json.dumps(release).encode(), 'application/json')
    if status == 409:
        # Release exists (e.g. job retried after adding a platform): add the links it is missing
        links_url = f'{api}/projects/{project}/releases/{tag}/assets/links'
        for link in links:
            status, body = request('POST', links_url, token, json.dumps(link).encode(), 'application/json')
            if status in (200, 201):
                print(f"Added link {link['name']} to existing release {tag}")
            elif status == 400 and 'taken' in str(body):
                print(f"Release {tag} already has {link['direct_asset_path']}")
            else:
                sys.exit(f"Adding link {link['name']} failed ({status}): {body}")
        return
    if status not in (200, 201):
        sys.exit(f'Creating release {tag} failed ({status}): {body}')
    print(f'Created release {tag}: {project_url}/-/releases/{tag}')


if __name__ == '__main__':
    main()
