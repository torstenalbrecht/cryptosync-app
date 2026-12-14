const Path = require('path');
const WebExtConfig = require('./webext.config');

module.exports = (env, argv) => {
  const webExtConfig = WebExtConfig(env, argv, { manifestPath: './res/webext/chromium/manifest.json' });
  return {
    ...webExtConfig,
    entry: {
      ...webExtConfig.entry,
      app: './src/modules/webext/chromium/chromium-app/chromium-app.module.ts',
      background: './src/modules/webext/chromium/chromium-background/chromium-background.module.ts',
      'service-worker': './src/modules/webext/chromium/chromium-mv3/chromium-service-worker.ts'
    },
    output: {
      ...webExtConfig.output,
      // Manifest V3 service worker lives at the extension root so relative asset paths resolve as before
      filename: (pathData) => (pathData.chunk.name === 'service-worker' ? '../service-worker.js' : '[name].js'),
      path: Path.resolve(__dirname, '../build/chromium/assets')
    },
    resolve: {
      ...webExtConfig.resolve,
      alias: {
        ...webExtConfig.resolve?.alias,
        // Manifest V3: background runs in an offscreen document that reaches extension APIs via the service worker
        'webextension-polyfill$': Path.resolve(__dirname, '../src/modules/webext/chromium/chromium-mv3/browser-shim.ts')
      }
    }
  };
};
