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

  // Copy gradle.properties
  if (ctx.opts.options.release) {
    source = path.join(ctx.opts.projectRoot, 'gradle.release.properties');
  } else {
    source = path.join(ctx.opts.projectRoot, 'gradle.dev.properties');
  }
  destination = path.join(ctx.opts.projectRoot, 'platforms/android/app/gradle.properties');
  fs.copyFileSync(source, destination);
};
