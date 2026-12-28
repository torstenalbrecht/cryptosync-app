const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const version = fs.readFileSync(path.resolve(__dirname, '../PACKAGE_VERSION'), 'utf8');
const pathToApk = path.resolve(
  __dirname,
  '../build/android/platforms/android/app/build/outputs/apk/release/app-release.apk'
);
const outputDir = path.resolve(__dirname, '../dist');
const outputFilePath = `${outputDir}/cryptosync_${version}_android.apk`;
const pathToKeyStore = path.resolve(__dirname, '../build/android/cryptosync.keystore');
const signingAlias = process.env.SIGNING_ALIAS;
const signingPassword = process.env.SIGNING_PASSWORD;
const signingStorePassword = process.env.SIGNING_STORE_PASSWORD;

if (!signingAlias || !signingPassword || !signingStorePassword) {
  throw new Error('Signing values incomplete');
}

if (fs.existsSync(pathToApk)) {
  fs.unlinkSync(pathToApk);
}
if (fs.existsSync(outputFilePath)) {
  fs.unlinkSync(outputFilePath);
}

// No shell in between: special characters in the passwords reach cordova unchanged
execFile(
  'cordova',
  [
    'build',
    'android',
    '--release',
    '--',
    '--packageType=apk',
    `--keystore=${pathToKeyStore}`,
    `--storePassword=${signingStorePassword}`,
    `--alias=${signingAlias}`,
    `--password=${signingPassword}`
  ],
  { cwd: './build/android', maxBuffer: 64 * 1024 * 1024 },
  (error, stdout, stderr) => {
    if (stderr) {
      console.log(stderr);
    }
    if (error) {
      // Don't print the error itself: its message contains the command line including the passwords
      console.log(stdout);
      console.error(`cordova build failed (${error.code ?? error.signal})`);
      process.exit(1);
    }

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir);
    }
    fs.copyFileSync(pathToApk, outputFilePath);
  }
);
