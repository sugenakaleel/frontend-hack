const {
  withAndroidStyles,
  withAppBuildGradle,
  withProjectBuildGradle,
} = require('expo/config-plugins');

const MARKER_BEGIN = '// @generated begin masari-windows-cmake-path-fix';
const MARKER_END = '// @generated end masari-windows-cmake-path-fix';

const GRADLE_SNIPPET = `${MARKER_BEGIN}
import org.apache.tools.ant.taskdefs.condition.Os

subprojects { subproject ->
  if (Os.isFamily(Os.FAMILY_WINDOWS)) {
    def configureShortCmake = {
      def androidExt = subproject.extensions.findByName("android")
      if (androidExt != null) {
        def userHome = (System.getProperty("user.home") ?: System.getenv("LOCALAPPDATA") ?: "C:/temp").replace('\\\\', '/')
        def shortId = Integer.toString(Math.abs(subproject.path.hashCode()), 36).take(4)
        androidExt.externalNativeBuild.cmake.buildStagingDirectory = subproject.file("\${userHome}/.cx/\${shortId}")
        androidExt.defaultConfig.externalNativeBuild.cmake.arguments("-DCMAKE_OBJECT_PATH_MAX=240")
      }
    }
    subproject.plugins.withId("com.android.library") { configureShortCmake() }
    subproject.plugins.withId("com.android.application") { configureShortCmake() }
  }
}
${MARKER_END}`;

function applyForceDarkDisabler(config) {
  return withAndroidStyles(config, (modConfig) => {
    const styles = modConfig.modResults.resources?.style ?? [];
    const appTheme = styles.find((s) => s.$?.name === 'AppTheme');
    if (appTheme) {
      appTheme.item = appTheme.item ?? [];
      const existing = appTheme.item.find(
        (it) => it.$?.name === 'android:forceDarkAllowed',
      );
      if (existing) {
        existing._ = 'false';
      } else {
        appTheme.item.push({
          $: { name: 'android:forceDarkAllowed' },
          _: 'false',
        });
      }
    }
    return modConfig;
  });
}

function applyUserAndroidDebugKeystore(config) {
  return withAppBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    const defaultDebugStoreLine = "storeFile file('debug.keystore')";
    const userDebugStoreBlock = [
      'def userDebugKeystore = new File(System.getProperty("user.home") ?: "", ".android/debug.keystore")',
      "            storeFile(userDebugKeystore.exists() ? userDebugKeystore : file('debug.keystore'))",
    ].join('\n');

    if (
      contents.includes(defaultDebugStoreLine) &&
      !contents.includes('userDebugKeystore')
    ) {
      contents = contents.replace(defaultDebugStoreLine, userDebugStoreBlock);
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });
}

module.exports = function withWindowsCmakePathFix(config) {
  const withGradle = withProjectBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    const existingPattern = new RegExp(
      `${MARKER_BEGIN}[\\s\\S]*?${MARKER_END}`,
      'm',
    );
    if (existingPattern.test(contents)) {
      contents = contents.replace(existingPattern, GRADLE_SNIPPET);
    } else if (contents.includes('apply plugin: "expo-root-project"')) {
      contents = contents.replace(
        'apply plugin: "expo-root-project"',
        `${GRADLE_SNIPPET}\n\napply plugin: "expo-root-project"`,
      );
    } else {
      contents = `${contents.trimEnd()}\n\n${GRADLE_SNIPPET}\n`;
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });
  return applyUserAndroidDebugKeystore(applyForceDarkDisabler(withGradle));
};
