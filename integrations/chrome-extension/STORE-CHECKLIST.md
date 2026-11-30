# Chrome Web Store Submission Checklist

1. **Manifest v3 Compliance:** `manifest_version: 3`, strict CSP `script-src 'self'; object-src 'self'`, zero remote code loading.
2. **Minimal Permissions:** `permissions: ["activeTab", "scripting", "sidePanel", "storage"]`, zero `host_permissions`, zero background service workers.
3. **Icons & Assets:** PNG icons at 16x16, 48x48, and 128x128 (`icons/icon16.png`, `icons/icon48.png`, `icons/icon128.png`) plus `popup.html` and `sidepanel.html`.
4. **Bilingual UI (RU/EN):** Client-side RU/EN switcher with zero external translation calls.
5. **Privacy Disclosure:** See `PRIVACY.md` for single-purpose active-tab inspection, in-memory `chrome.storage.session` handoff, and zero-telemetry guarantees.
