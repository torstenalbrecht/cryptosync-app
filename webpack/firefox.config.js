const Path = require('path');
const WebExtConfig = require('./webext.config');

module.exports = (env, argv) => {
  const webExtConfig = WebExtConfig(env, argv);

  // Add Firefox browser_specific_settings entry to manifest
  const copyPlugin = webExtConfig.plugins.find((p) => p.constructor.name === 'CopyPlugin');
  const manifestPattern = copyPlugin.patterns.find((p) => p.from.indexOf('manifest.json') > -1);
  const webExtTransfrom = manifestPattern.transform;
  manifestPattern.transform = (buffer) => {
    const webExtTransfromResult = webExtTransfrom(buffer);
    const manifest = JSON.parse(webExtTransfromResult);
    manifest.browser_specific_settings = {
      gecko: {
        id: 'cryptosync@torstenalbrecht.com',
        // Firefox 140+ shows the built-in data collection consent for the declaration below
        strict_min_version: '140.0',
        data_collection_permissions: {
          // Bookmarks are sent (end-to-end encrypted) to the sync service chosen by the user
          required: ['bookmarksInfo']
        }
      }
    };
    return JSON.stringify(manifest, null, 2);
  };

  return {
    ...webExtConfig,
    entry: {
      ...webExtConfig.entry,
      app: './src/modules/webext/firefox/firefox-app/firefox-app.module.ts',
      background: './src/modules/webext/firefox/firefox-background/firefox-background.module.ts'
    },
    output: {
      ...webExtConfig.output,
      path: Path.resolve(__dirname, '../build/firefox/assets')
    }
  };
};
