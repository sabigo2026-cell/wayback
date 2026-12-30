// WakaBack Premium settings.
// Fill these in after creating the Firebase project and RevenueCat app (see PREMIUM-SETUP.md).
// While "firebase" is null, the app works as before and Premium shows "coming soon".
window.WAKA_CONFIG = {
  firebase: {
    apiKey: "AIzaSyAu64LZHAfsIiHoU1KZ7CYKq-gUbY0_CwE",
    authDomain: "wakaback-4dae2.firebaseapp.com",
    projectId: "wakaback-4dae2",
    storageBucket: "wakaback-4dae2.firebasestorage.app",
    messagingSenderId: "344640850494",
    appId: "1:344640850494:web:1f942d974d2d8551e0df6f"
  },
  revenuecat: { android: "", ios: "" },   // RevenueCat public SDK keys (goog_… and appl_…)
  appCheck: { recaptchaSiteKey: "" },     // App Check (PREMIUM-SETUP.md, Part 6): the reCAPTCHA v3 *site* key
  entitlement: "premium",                  // RevenueCat entitlement name
  liveUrl: "https://wakaback.app/live.html",
  storeBilling: false                      // true = Google Play / App Store payments only (also turns on by itself when installed from the Play Store)
};
