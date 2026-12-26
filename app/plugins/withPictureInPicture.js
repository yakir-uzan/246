// The main screen may shrink to a small window over other apps. Its size changes are already handled by the app
// (configChanges in the template), so a playing video is not restarted.
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

module.exports = (config) => withAndroidManifest(config, (c) => {
  const main = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults);
  main.$['android:supportsPictureInPicture'] = 'true';
  const wanted = ['screenSize', 'smallestScreenSize', 'screenLayout', 'orientation'];
  const now = (main.$['android:configChanges'] ?? '').split('|').filter(Boolean);
  main.$['android:configChanges'] = [...new Set([...now, ...wanted])].join('|');
  return c;
});
