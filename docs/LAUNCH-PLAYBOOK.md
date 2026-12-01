# Reproleaf 3.0 Launch Playbook (0 to First 100+ Active Users)

Target hub: `https://evolkov.tech/tools/reproleaf/` (EN: `https://evolkov.tech/en/tools/reproleaf/`)
Public MCP endpoint: `https://evolkov.tech/mcp/reproleaf`

## 1. Pre-Publish Live Case Studies (Day 1)

Generate 3 shareable reports from `evolkov.tech/tools/reproleaf` (`Share Report Link` + SVG Open Graph card `/wp-json/evolkov/v1/reproleaf-share-card/{id}`):

1. Fast editorial leader vs slow competitor (`Domain Battle A vs B`).
2. Clean guest-post donor (`BUY`) vs expired/noindex farm (`AVOID`) in `Link Donor & PBN Vetter`.
3. `Site Explorer` + `Keyword & Link Gap` breakdown for 2 well-known public SaaS domains in the same niche.

Keep the exact `?share=<id>` URLs and direct `?mode=explorer&domain=<domain>#url-check` deep links ready before posting.

## 2. Russian Community Distribution (SEO Telegram Chats, VC.ru, Habr)

```text
Собрал бесплатный Ahrefs-lite + аудит AI/GEO в одном окне без регистрации:
https://evolkov.tech/tools/reproleaf/

Что внутри:
- Site Explorer: Authority (DataForSEO / OpenPageRank), ссылающиеся домены, анкоры, органический трафик и топ-ключи, помесячная история и конкуренты в выдаче.
- Keyword Gap и Link Intersect ($0): сравнение 1-2 конкурентов по общему кэшу — упущенные ключи и общие доноры с кнопкой быстрой проверки на PBN.
- Проверка доноров (RDAP + Wayback CDX + исходящие + пакет до 15 URL + выгрузка в CSV и Google Таблицы).
- Готовность к AI-поиску: /llms.txt, OAI-SearchBot, PerplexityBot, GPTBot, ClaudeBot, JSON-LD.

Буду благодарен за фидбек: каких срезов или отчётов не хватает в повседневной работе SEO/линкбилдера?
```

## 3. English Distribution (Reddit r/TechSEO, r/SEO, X)

```text
I built a free, zero-signup Site Explorer, PBN/Link Donor Vetter, and AI/GEO Checker in one workspace:
https://evolkov.tech/en/tools/reproleaf/

Key workflows:
- Site Explorer: Domain Authority, referring domains, anchor distribution, organic ETV & ranked keywords, plus monthly trend snapshots.
- Zero-cost Keyword Gap & Link Intersect across cached competitors, with 1-click CSV and Google Sheets TSV export.
- Bulk Donor Vetter (up to 15 URLs with RDAP age, Wayback gaps, dofollow ratio, and spam flags) + shareable report links.
- Optional Chrome MV3 extension + local 25k-URL CLI & 51-tool MCP server (`npx reproleaf ui --allow-network`).

Would appreciate feedback on edge cases or additional exports you rely on daily.
```

## 4. Directory & Marketplace Submissions

1. Submit the Chrome MV3 extension package using the store metadata and permission justifications in [CHROME-WEB-STORE-LISTING.md](./CHROME-WEB-STORE-LISTING.md).
2. Submit `https://evolkov.tech/mcp/reproleaf` and npm package metadata (`npx reproleaf mcp`) to the directories listed in [MCP-DIRECTORIES.md](./MCP-DIRECTORIES.md).
3. Verify at least 10 popular public domains are warmed in `reproleaf_domain_cache` after deploy so first-time visitors see populated `Public cached reports` links and instant `$0` Keyword Gap demos.
