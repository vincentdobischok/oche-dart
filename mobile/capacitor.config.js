/* Einstellungen der Hülle. Kennung und Version: app.json. Name: ../dev/app-name.json.
   Kein server.url: Alles liegt in der App, sie läuft ohne Netz. */
const app = require('./app.json');
const { name } = require('../dev/app-name.json');

module.exports = {
  appId: app.id,
  appName: name,
  webDir: 'www',
  loggingBehavior: 'debug',
  // Ältere Android-WebViews (vor dem Update über Google Play) kommen mit der Oberfläche nicht klar: eigene Seite mit Hinweis statt leerem Bild
  server: { errorPath: 'alt.html' },
  android: { minWebViewVersion: 108 },
  ios: { contentInset: 'never', scrollEnabled: false },
  plugins: {
    SplashScreen: { launchAutoHide: false },
    Keyboard: { resize: 'native' },
    // Die Oberfläche hält selbst Abstand zu Statusleiste, Kerbe und Gestenleiste (viewport-fit=cover)
    SystemBars: { insetsHandling: 'css', initialViewportFitValueHint: 'cover', style: 'DEFAULT' }
  }
};
