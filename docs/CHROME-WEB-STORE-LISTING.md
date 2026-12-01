# Reproleaf Chrome Web Store & Edge Add-ons Launch Kit (v3.0.0)

## Store Metadata

- **Name (EN, 45 chars):** `Reproleaf - SEO, AI/GEO & JS Diff Inspector`
- **Summary (EN, 129 chars / 132 max):** `Free 9-tab SEO & AI/GEO Side Panel: On-page, SERP Preview, Live CWV, /llms.txt, Raw vs JS Diff, Shareable Audit Card & Zero Track.`
- **Summary (RU, 127 chars / 132 max):** `Бесплатный 9-вкладочный SEO и AI/GEO инспектор: тегаж, SERP, CWV, /llms.txt, JS Diff, PNG-карточка аудита без слежки и оплаты.`
- **Category:** Developer Tools (Primary) / Productivity (Secondary)
- **Official Homepage:** `https://evolkov.tech/tools/reproleaf/`
- **Privacy Policy URL:** `https://github.com/vei66rus/reproleaf/blob/main/integrations/chrome-extension/PRIVACY.md`
- **Support URL:** `https://github.com/vei66rus/reproleaf/issues`

## Detailed Store Description (EN)

Reproleaf is a fast, 100% free, zero-tracking technical SEO and AI Search (GEO) inspector built directly into Chrome's Popup and Side Panel.

Inspect any webpage in one click with zero account signup, zero paywalls, and zero background telemetry:

1. **Overview & Google SERP Pixel Preview**
   - Exact pixel-width measurement for Title (580px limit) and Meta Description (920px limit).
   - Canonical, indexability directives (`noindex`, `nosnippet`), `lang`, viewport, and reading time.
   - Live Core Web Vitals (`TTFB`, `FCP`, `LCP`, `CLS`) plus 1-click on-page LCP element highlighting.

2. **6-Axis Analytics, Radar Chart & Viral Audit Card (PNG)**
   - Instant `0-100` Overall Health Grade (`A-F`) and `AI/GEO` readiness score with local trend history.
   - One-click **Audit Card (PNG)** export (`1200x630`) ready to drop into Slack, Telegram, X, LinkedIn, or client presentations.
   - Standalone single-file HTML audit report export for offline sharing.

3. **AI Search (GEO), /llms.txt & Raw HTML vs JS Hydration Diff**
   - Splits `robots.txt` directives into AI Search bots (`OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot`, `Applebot-Extended`) vs AI Training bots (`GPTBot`, `ClaudeBot`, `CCBot`, `Google-Extended`).
   - Validates `/llms.txt` and catches SPA Soft-404 HTML fallbacks automatically.
   - Compares server Raw HTML against Chrome's rendered DOM to measure how much content, Title, Canonical, Schema, or internal links depend on JavaScript.

4. **Headings, Links, Images, Schema & Social**
   - Visualizes Heading hierarchy (`H1-H6`), detects skipped levels, and exports clean Markdown outlines.
   - Classifies Internal, External, `nofollow`, `sponsored`, and `ugc` links with on-demand broken link checking and on-page highlighting.
   - Spots missing image `alt`, missing `width`/`height` CLS risks, lazy hero images, JSON-LD / Microdata blocks, Open Graph, Twitter Cards, and `hreflang`.

5. **Google SERP Overlay, Local Search Simulator & One-Click Workbench Bridge**
   - Number organic SERP positions `#1..#10`, highlight target domains in search results, simulate depersonalized searches across locations/languages, and export SERP results to CSV.
   - Extract Top-10 SERP URLs + AI Overview citations directly into **Reproleaf Workbench** (`127.0.0.1:4179`) or copy ready-to-paste prompts for Cursor and Claude.

## Detailed Store Description (RU)

Reproleaf — бесплатный технический SEO и AI/GEO инспектор в формате Popup и Side Panel для Chrome без подписок, регистрации и фоновой слежки.

Ключевые возможности:
- **Обзор и SERP-превью Google**: точная ширина Title (до 580 px) и Description (до 920 px), canonical, директивы индексации, живые Core Web Vitals (TTFB, FCP, LCP, CLS) и подсветка LCP-элемента на странице.
- **Аналитика по 6 осям и PNG-карточка аудита**: мгновенная оценка сайта от A до F, радар здоровья страницы, история изменений и экспорт готовой карточки `1200x630` в 1 клик для клиентов и командных чатов.
- **AI Search (GEO), /llms.txt и Raw vs JS Diff**: раздельная проверка AI-поисковиков (`OAI-SearchBot`, `PerplexityBot`) и training-ботов (`GPTBot`, `CCBot`), проверка `/llms.txt` на Soft-404, сравнение исходного HTML и DOM после выполнения JavaScript.
- **Структура, ссылки, изображения, Schema и соцсети**: дерево H1-H6, проверка битых внутренних ссылок на странице, поиск тяжелых изображений и отсутствующих атрибутов CLS, JSON-LD, Open Graph и hreflang.
- **SERP-инструменты и мост в Reproleaf Workbench**: нумерация позиций выдачи `#1..#10`, подсветка конкурентов, симулятор локального поиска и отправка Top-10 выдачи в локальный Reproleaf Workbench в 1 клик.

## CWS Privacy Tab Answers

- **Single purpose statement:** Inspects the user-initiated active browser tab for technical SEO metadata, Core Web Vitals, DOM structure, Schema.org, AI crawler rules, and SERP extraction.
- **Data usage declarations:**
  - Does NOT collect Personally Identifiable Information, health, financial, authentication, communications, location, web history, or user activity.
  - Uses `chrome.storage.local` and `chrome.storage.session` strictly on-device.
  - Does NOT sell or transfer user data to third parties.
  - Does NOT use remote code (`script-src 'self'`).
