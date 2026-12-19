<div align="center">

# 🤝 Contributing to MeadowBee

### Help us build the warmest, most encouraging open-source spelling bee sanctuary for families & classrooms

[![Back to README](https://img.shields.io/badge/Back_to_README-2A7D4F?style=for-the-badge)](README.md)
[![Architecture Guide](https://img.shields.io/badge/Architecture_Guide-1F6899?style=for-the-badge)](docs/ARCHITECTURE.md)

</div>

---

Thank you for caring about making learning joyful for kids! Whether you're fixing a small typo, improving accessibility, refining mobile PWA behavior, or adding a gentle new learning feature, your contributions are warmly welcomed.

## 🛠️ Development Setup

```bash
# 1. Fork & clone your fork
git clone https://github.com/your-username/meadowbee.git
cd meadowbee

# 2. Install dependencies
npm install

# 3. Start the dev server (http://localhost:3001)
npm run dev
```

## ✅ Before Opening a Pull Request

Please run all four quality checks locally and confirm they pass with zero errors:

```bash
npm run lint          # Strict TypeScript check (tsc --noEmit)
npm test              # Full unit test suite (73+ tests)
npm run check:rules   # Firestore security rules verification
npm run build         # Production Vite + PWA build
```

## 🎨 Beuk Studio Design Principles

When adding or updating UI components, please honor MeadowBee's storybook craft:

- **Warm, Calm & Tactile**: Use our linen cream (`#FBF9F1`), meadow green (`#2A7D4F`), and sunlit honey (`#C27A0A`) palette—never harsh neon gradients or casino-style flashing popups.
- **Both Day & Night Modes**: Verify every new surface, card, border, and text token in **both** Sunlit Day and Starlit Night modes (`dark:` Tailwind variants).
- **Phone-First Usability**: Test touch targets (`44px+`), native mobile keyboard focus behavior, and narrow portrait viewports (`390×844`).
- **Gentle Encouragement**: Error states and missed spelling words should always feel warm, clear, and encouraging for children ages 6–14.
- **No Browser Dialogs**: Never use `window.alert`, `window.confirm`, or `window.open`—use accessible in-app modals that work smoothly inside installed iOS/Android PWAs.

## 🔒 Family Privacy & Content Standards

- **Zero Personal Data**: Never commit personal email addresses, real children's names, API keys, or `.env` files. Use playful demo names like **Clover** and **Sunny** in tests, docs, and screenshots.
- **Respect Copyright**: Never commit copyrighted third-party competition word lists. Use original/public-domain words or follow [`docs/WORD_SOURCES.md`](docs/WORD_SOURCES.md).
- **Keep the PWA Lean**: Large documentation screenshots belong in `public/tour/` (which is excluded from the Service Worker precache via `globIgnores` in `vite.config.ts`).

## 📦 Releasing New Builds

If your PR ships a user-facing release, bump `APP_BUILD_NUMBER` in `src/buildVersion.ts` and add a concise entry to `CHANGELOG.md` so installed PWAs receive the update cleanly via `/version.json`.

---

*Thank you for helping MeadowBee bloom!* 🐝🌻
