const fs = require('fs');
const path = require('path');

module.exports = (ctx) => {
  let source;

  // The project folder comes from Cordova, the other parts are fixed names or listed from that folder
  // nosemgrep: path-join-resolve-traversal
  const inProject = (...parts) => path.join(ctx.opts.projectRoot, ...parts);

  // Copy build-extras.gradle
  fs.copyFileSync(inProject('build-extras.gradle'), inProject('platforms/android/app/build-extras.gradle'));

  // cordova-plugin-qrscanner ships an outdated Gradle file (jcenter, compile(), support library).
  // Cordova copies it as platforms/android/cordova-plugin-qrscanner/<project>-qrscanner.gradle;
  // replace it with current dependencies from Maven Central (AndroidX).
  const qrDir = 'platforms/android/cordova-plugin-qrscanner';
  if (fs.existsSync(inProject(qrDir))) {
    fs.readdirSync(inProject(qrDir))
      .filter((name) => name.endsWith('.gradle'))
      .forEach((name) => {
        fs.writeFileSync(
          inProject(qrDir, name),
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
  const qrJavaPath = inProject('platforms/android/app/src/main/java/com/bitpay/cordova/qrscanner/QRScanner.java');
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
    source = inProject('gradle.release.properties');
  } else {
    source = inProject('gradle.dev.properties');
  }
  fs.copyFileSync(source, inProject('platforms/android/app/gradle.properties'));
};
