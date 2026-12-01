# Chrome Web Store & Edge Add-ons Launch Kit

Ready-to-paste copy, permission justifications, privacy answers, and submission workflow for **Reproleaf 3.0.0** (`dist/extensions/reproleaf-chrome-extension-3.0.0.zip`).

## Package Details

- Archive: `dist/extensions/reproleaf-chrome-extension-3.0.0.zip` (Manifest V3, `3.0.0`)
- Permissions: `activeTab`, `scripting`, `sidePanel`, `storage` (zero `host_permissions`, zero background service worker)
- CSP: `script-src 'self'; object-src 'self'`
- Category: Developer Tools
- Official URL: `https://evolkov.tech/en/tools/reproleaf`
- Support URL: `https://github.com/vei66rus/reproleaf/issues`
- Privacy Policy URL: `https://evolkov.tech/en/tools/reproleaf/privacy` (source text in `integrations/chrome-extension/PRIVACY.md`)

---

## English Store Listing (Primary)

### Name (43 / 75 chars)
```text
Reproleaf — SEO, AI/GEO & JS Diff Inspector
```

### Short Description (125 / 132 chars)
```text
4-in-1 SEO Side Panel: On-page, SERP Preview, Live CWV, AI/GEO & /llms.txt, JS Diff & Broken Links. Zero tracking, activeTab.
```

### Detailed Description
```text
Reproleaf replaces four separate SEO browser extensions with one flat, zero-tracking Chrome Side Panel & Popup built for technical SEOs, engineers, and agencies.

Why install Reproleaf instead of basic on-page extensions:

1. AI Search & GEO Readiness (Built-In)
- Instant validation of same-origin /llms.txt (including SPA HTML soft-404 detection)
- Separate robots.txt policy matrix for AI Search bots (OAI-SearchBot, PerplexityBot, Claude-SearchBot, Applebot) vs AI Training crawlers (GPTBot, Google-Extended, CCBot, Bytespider)
- Non-JS visible word count and AI snippet restriction checks (max-snippet, nosnippet, data-nosnippet)

2. Server HTML vs Rendered DOM JS Diff + HTTP Headers
- Fetch the initial HTTP server response on demand and compare Title, Description, Canonical, Robots Meta, H1, Schema JSON-LD count, and visible words directly against Chrome's rendered DOM
- View key response headers (HTTP status, content-type, x-robots-tag, cache-control, server, content-encoding) without opening DevTools

3. Live Core Web Vitals & On-Page Highlights
- Real-tab TTFB, FCP, LCP, CLS, HTTP protocol, HTML transfer size, and LCP element selector
- One-click visual page overlays to highlight the LCP element, broken internal links, missing-alt images, oversized images, nofollow/sponsored/external links

4. Full On-Page, SERP Preview, Links, Images & Schema
- Pixel-accurate Google SERP Title (580px) & Description (920px) widths + authentic Google snippet preview
- Same-origin batch internal link checker (detects 4xx/5xx & redirects) + 1-click CSV export for links and images
- Interactive Chrome Side Panel: navigate across multiple pages while keeping your inspector docked side-by-side
- Open-source companion Reproleaf Workbench CLI (`npx reproleaf ui`) for 25,000-URL crawls, Site Graph, Log/GSC analysis, 24/7 Watch alerts, and White-Label PDF/HTML Client Reports

Privacy by architecture:
- Uses activeTab + click-triggered scripting only — never injects scripts passively and cannot read browsing history
- Zero analytics, zero cookies, zero external telemetry servers
```

---

## Russian Localization (`ru`)

### Название (45 символов)
```text
Reproleaf — SEO, AI/GEO и JS Diff инспектор
```

### Короткое описание (129 / 132 символов)
```text
4-в-1 SEO панель: Meta и SERP-пиксели, Live CWV, AI/GEO (/llms.txt), JS Diff, битые ссылки и Side Panel. Без слежки, activeTab.
```

### Подробное описание
```text
Reproleaf объединяет 4 привычных SEO-плагина в одной чистой панели Chrome Side Panel и Popup — без фоновой слежки и широких прав доступа.

Основные возможности:
- Полный On-Page анализ: URL, Indexability, Title и Description в пикселях (580px / 920px), живой предпросмотр сниппета Google SERP, Canonical, директивы robots/lang/viewport.
- AI & GEO аудит: проверка /llms.txt (включая обнаружение SPA soft-404), раздельная матрица допуска поисковых AI-ботов (OAI-SearchBot, PerplexityBot, ClaudeBot) и обучающих краулеров (GPTBot, Google-Extended, CCBot), подсчёт текста без JavaScript.
- Raw HTML vs Rendered DOM Diff и HTTP-заголовки: сравнение исходного HTML ответа сервера и итогового DOM Chrome прямо во вкладке.
- Live Core Web Vitals и подсветка на странице: замер TTFB, FCP, LCP, CLS, подсветка LCP-элемента, битых ссылок, nofollow и переразмеренных изображений.
- Пакетная проверка внутренних ссылок на 4xx/5xx, анализ alt/размеров картинок, JSON-LD Schema, Open Graph, Twitter Card и Hreflang, экспорт ссылок и изображений в CSV в 1 клик.
- Режим Chrome Side Panel: панель не закрывается при переходе по страницам сайта.

Приватность:
- Запрашивает только права activeTab, scripting, sidePanel и storage (ноль host_permissions и фоновых сервис-воркеров).
- Анализ запускается исключительно по клику пользователя, данные не собираются и не передаются на сторонние серверы.
```

---

## Privacy Practices Tab Answers (Chrome Web Store Dashboard)

### Single Purpose Statement
```text
Provide on-demand, user-initiated on-page SEO, AI search readiness (robots.txt / llms.txt), Raw-vs-Rendered HTML diff, and Core Web Vitals inspection for the currently active browser tab in the popup and Chrome Side Panel.
```

### Permission Justifications
- **`activeTab`:** Required to read DOM metadata, performance timing, headings, links, images, and structured data of the single tab currently open when the user explicitly clicks the extension icon or inspect button, without requesting broad host permissions.
- **`scripting`:** Required to execute self-contained DOM inspection, on-page highlight overlays (LCP element, missing alt, oversized images, broken links, and user-triggered Google SERP position numbers/domain highlighting), and user-triggered same-origin `/robots.txt`, `/llms.txt`, raw HTML diff, and internal link status checks inside the active tab only on user action.
- **`sidePanel`:** Required to open and render the docked Chrome Side Panel view so users can keep inspection results open while navigating between pages in the tab.
- **`storage`:** Uses `chrome.storage.session` in memory to pass the current tab's captured inspection snapshot between the popup action and the Chrome Side Panel, and `chrome.storage.local` strictly on-device to store user-bookmarked URLs in Saved URLs and Local Search Simulator preferences (location, domain, language, highlight list). Zero browsing history is tracked or transmitted externally.

### Remote Code Certification
- Answer: **No, I am not using Remote code.** (All UI modules and logic are packaged locally under strict CSP `script-src 'self'; object-src 'self'`.)

### Data Usage Disclosure
- Check **No** to data collection/sale/transfer. Zero user activity, browsing history, analytics, or authentication data is collected or transmitted outside the user's browser tab.

---

## Promotional Screenshots Included (`docs/chrome-web-store/assets/`)

- `01-overview-serp-cwv.png` (`1280x800`) — Overview, SERP Pixel Width, Google Snippet Preview & Core Web Vitals
- `02-ai-geo-llms-audit.png` (`1280x800`) — AI & GEO Score, `/llms.txt` Check & AI Search/Training Bot Matrix
- `03-raw-vs-rendered-js-diff.png` (`1280x800`) — HTTP Response Headers & Raw HTML vs Rendered DOM Diff
- `04-links-audit-highlights.png` (`1280x800`) — Segmented Link Filter, Internal Link Status & Highlight Overlays
- `05-workbench-watch-reports.png` (`1280x800`) — Free Companion Reproleaf Workbench (Trends, Architecture, Watch 24/7 & Client Reports)
- `promo-tile-440x280.png` (`440x280`) — Store Promotional Small Tile

---

## Parallel Submission Checklist

1. **Chrome Web Store ($5 one-time):** Upload `dist/extensions/reproleaf-chrome-extension-3.0.0.zip`, verify `evolkov.tech` via Search Console, paste EN + RU listings, attach the 5 `1280x800` screenshots + `promo-tile-440x280.png`.
2. **Microsoft Edge Add-ons ($0 free):** Upload the identical `reproleaf-chrome-extension-3.0.0.zip` package directly in Partner Center (Manifest V3 `sidePanel` + `activeTab` is supported cleanly in Edge).
