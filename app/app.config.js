// The configuration itself is in app.json. Here: the Firebase file (kept out of git) and the address of the over-the-air updates.
module.exports = ({ config }) => ({
  ...config,
  android: { ...config.android, googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json' },
  updates: { ...config.updates, url: `https://u.expo.dev/${config.extra.eas.projectId}` },
});
