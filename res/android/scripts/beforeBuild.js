const fs = require('fs');
const path = require('path');

module.exports = (ctx) => {
  let source;
  let destination;

  // Copy build-extras.gradle
  source = path.join(ctx.opts.projectRoot, 'build-extras.gradle');
  destination = path.join(ctx.opts.projectRoot, 'platforms/android/app/build-extras.gradle');
  fs.copyFileSync(source, destination);

  // cordova-plugin-qrscanner ships an outdated Gradle file (jcenter, compile(), support library).
  // Cordova copies it as platforms/android/cordova-plugin-qrscanner/<project>-qrscanner.gradle;
  // replace it with current dependencies from Maven Central (AndroidX).
  const qrDir = path.join(ctx.opts.projectRoot, 'platforms/android/cordova-plugin-qrscanner');
  if (fs.existsSync(qrDir)) {
    fs.readdirSync(qrDir)
      .filter((name) => name.endsWith('.gradle'))
      .forEach((name) => {
        fs.writeFileSync(
          path.join(qrDir, name),
          [
            'repositories {',
            '    mavenCentral()',
            '}',
            '',
            'dependencies {',
            "    implementation 'com.journeyapps:zxing-android-embedded:4.3.0'",
            "    implementation 'androidx.appcompat:appcompat:1.7.0'",
            '}',
            ''
          ].join('\n'),
          'utf8'
        );
      });
  }

  // zxing-android-embedded 4.x dropped the 3-argument DefaultDecoderFactory constructor;
  // use the 4-argument one (scan type 0 = normal scan)
  const qrJavaPath = path.join(
    ctx.opts.projectRoot,
    'platforms/android/app/src/main/java/com/bitpay/cordova/qrscanner/QRScanner.java'
  );
  if (fs.existsSync(qrJavaPath)) {
    const qrJava = fs.readFileSync(qrJavaPath, 'utf8');
    fs.writeFileSync(
      qrJavaPath,
      qrJava.replace(
        'new DefaultDecoderFactory(formatList, null, null)',
        'new DefaultDecoderFactory(formatList, null, null, 0)'
      ),
      'utf8'
    );
  }

  // Copy gradle.properties
  if (ctx.opts.options.release) {
    source = path.join(ctx.opts.projectRoot, 'gradle.release.properties');
  } else {
    source = path.join(ctx.opts.projectRoot, 'gradle.dev.properties');
  }
  destination = path.join(ctx.opts.projectRoot, 'platforms/android/app/gradle.properties');
  fs.copyFileSync(source, destination);
};
