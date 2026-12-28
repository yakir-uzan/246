// The configuration itself is in app.json. Here: the Firebase file (kept out of git) and the address of the over-the-air updates.
module.exports = ({ config }) => {
  // The separate test environment in Expo Go: a name and a place of its own, so it never shares data with the app that is in use.
  if (process.env.EXPO_PUBLIC_TRIAL === '1') {
    const { eas: _, ...extra } = config.extra;
    return { ...config, name: '246 בדיקה', slug: 'app246-trial', extra, updates: undefined };
  }
  return {
    ...config,
    android: { ...config.android, googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json' },
    updates: { ...config.updates, url: `https://u.expo.dev/${config.extra.eas.projectId}` },
  };
};
