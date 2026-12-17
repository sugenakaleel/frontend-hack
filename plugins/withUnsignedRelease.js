const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withUnsignedRelease(config) {
  return withAppBuildGradle(config, (mod) => {
    const contents = mod.modResults.contents;
    const release = /(\bbuildTypes\s*\{[\s\S]*?\brelease\s*\{(?:\s*\/\/[^\r\n]*)*\s*signingConfig\s+)(signingConfigs\.debug|null)\b/;
    if (!release.test(contents)) {
      throw new Error('Unexpected Android release signing configuration. Review it before building.');
    }
    // Sign the final bundle outside Gradle so build plugins never receive the upload password.
    mod.modResults.contents = contents.replace(release, '$1null');
    return mod;
  });
};
