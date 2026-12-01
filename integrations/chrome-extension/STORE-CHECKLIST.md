# Chrome Web Store Submission Checklist

1. **Package Build:** Run `npm run package:extensions` and upload `dist/extensions/reproleaf-chrome-extension-3.0.0.zip`.
2. **Manifest v3 Compliance:** `manifest_version: 3`, strict CSP `script-src 'self'; object-src 'self'`, zero remote code loading, zero background service workers.
3. **Minimal Permissions & Store Justification:**
   - `activeTab`: Reads DOM metadata, headings, links, images, JSON-LD, Web Vitals, and SERP cards strictly when the user clicks the toolbar icon or triggers inspection.
   - `scripting`: Injects the read-only page extractor (`extractActivePageDom`), visual element highlighter (`togglePageHighlights`), or SERP position overlay (`applySerpOverlay`) into the currently active tab on user action.
   - `sidePanel`: Renders the 9-tab + 2-workflow-tab persistent inspector side panel alongside any audited page.
   - `storage`: Stores user-saved URLs, local SERP overlay settings, and per-URL audit trend snapshots locally (`chrome.storage.local` and `chrome.storage.session`).
   - **Host Permissions:** None (`host_permissions` omitted). Optional same-origin `/robots.txt`, `/llms.txt`, and raw HTML fetches occur on demand from the inspected page origin, and optional one-click handoff targets `http://127.0.0.1:4179/api/bridge/handoff` only when the user clicks "Send to Workbench".
4. **Icons & Required Graphic Assets:**
   - Extension icons included: `16x16`, `48x48`, `128x128` PNG (`icons/icon16.png`, `icons/icon48.png`, `icons/icon128.png`).
   - Store screenshot slots: `1280x800` PNG/JPEG (up to 5 screenshots showcasing Overview + CWV, 6-Axis Analytics + Audit Card, AI/GEO + `/llms.txt` + JS Diff, SERP Overlay + Top-10 Extractor, and Saved URL Comparison).
   - Small promo tile: `440x280` PNG/JPEG.
   - Marquee promo tile (optional): `1400x560` PNG/JPEG.
5. **Bilingual UI (RU/EN):** Client-side RU/EN switcher with zero external translation calls.
6. **Privacy Disclosure:** See `PRIVACY.md` and `docs/CHROME-WEB-STORE-LISTING.md` for CWS Privacy tab disclosures (Zero remote analytics, zero user tracking, single-purpose active-tab inspection).
