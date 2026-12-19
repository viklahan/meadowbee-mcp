<div align="center">

# 📱 MeadowBee — PWA Install & Offline Practice Guide

### Install MeadowBee like a native app on iPhone, iPad, Android & Desktop — with offline practice & automatic updates

[![Open Live App](https://img.shields.io/badge/Open_meadowbee.amplify.app-2A7D4F?style=for-the-badge)](https://meadowbee.amplify.app/)
[![Back to README](https://img.shields.io/badge/Back_to_README-C27A0A?style=for-the-badge)](../README.md)

</div>

---

## 📲 How to Install MeadowBee (Takes 15 Seconds)

Installing MeadowBee as a **Progressive Web App (PWA)** gives your child a dedicated Home Screen icon, full-screen distraction-free practice (no browser address bar!), and reliable offline support.

### 🍎 iPhone & iPad (Safari)
1. Open **[meadowbee.amplify.app](https://meadowbee.amplify.app/)** in **Safari** (Apple requires Safari for Home Screen installs).
2. Tap the **Share** button (the square with an upward arrow at the bottom or top of the screen).
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add** in the top-right corner—MeadowBee's golden hive icon now lives right on your Home Screen!

### 🤖 Android Phones & Tablets (Chrome / Samsung Internet)
1. Open **[meadowbee.amplify.app](https://meadowbee.amplify.app/)** in **Chrome**.
2. Tap the **Install MeadowBee** banner if it appears—or tap the **⋮ (three dots)** menu in the top-right corner.
3. Tap **Add to Home screen** → **Install**.
4. MeadowBee appears right in your app drawer and Home Screen just like a Play Store app.

### 💻 Desktop (Mac, Windows & Chromebook — Chrome / Edge)
1. Visit **[meadowbee.amplify.app](https://meadowbee.amplify.app/)** in Chrome or Microsoft Edge.
2. Click the **Install icon** (monitor with a downward arrow) on the right side of the address bar.
3. Click **Install** to launch MeadowBee in its own clean storybook window.

---

## ✈️ What Works Offline?

Once you've opened MeadowBee at least once while online:

| Feature | Offline Support | Notes |
| :--- | :---: | :--- |
| **Voice Spelling Bee & Letter Scramble** | ✅ Yes | Uses built-in device voices & cached word banks |
| **12-Stage Meadow Map & Daily Bouquet** | ✅ Yes | All built-in curriculum stages work offline |
| **Previously Synced Custom Word Lists** | ✅ Yes | Cached locally in IndexedDB |
| **Rewards Vault & Earned Badges** | ✅ Yes | Updates sync automatically to Firestore once back online |
| **Free 12-Sticker Pack Downloads** | ✅ Yes | Rendered 100% locally in your browser |
| **Google Sign-In / Switching New Family Accounts** | 🌐 Needs Wi-Fi | Initial Google sign-in requires an internet connection |

> 💡 **Travel Tip:** Before a flight or road trip, open MeadowBee once on Wi-Fi so your family's latest custom word lists and kid profiles are freshly cached on the device.

---

## 🔄 Automatic Self-Healing Updates (No Stuck Caches!)

PWAs on mobile devices can sometimes hold onto old cached versions after an update. MeadowBee includes a **pre-boot self-healing updater** built right into startup:

1. Every time you open MeadowBee while online, it fetches a tiny `/version.json` file with `cache: 'no-store'`.
2. If a newer build number (e.g., **Build #9** or higher) is live on the server, MeadowBee automatically:
   - Unregisters the older Service Worker
   - Clears stale cached assets
   - Reloads cleanly into the fresh build in under a second
3. You can always verify your installed version by checking the subtle **Build #** badge in the landing footer or Help Guide.

### Troubleshooting an Older Home Screen Icon
If an older installed icon ever seems stuck on a previous build:
1. Make sure you're connected to Wi-Fi and fully swipe MeadowBee closed from your phone's app switcher, then reopen it once (the pre-boot updater will refresh it automatically).
2. If you see a **Google Sign-In `auth/unauthorized-domain`** error on a custom self-hosted URL, add your domain under **Firebase Console → Authentication → Settings → Authorized domains** (see [`SELF_HOSTING_GUIDE.md`](SELF_HOSTING_GUIDE.md#2-firebase-authentication--authorized-domains)).

---

<div align="center">

[**Next: Free 12-Sticker Pack Giveaway & Print Guide →**](STICKER_GIVEAWAY_GUIDE.md)

</div>
