# 2026 AI Search & Technical SEO Benchmark (100 Domains)

- Generated at: 2026-12-01T05:17:57.712Z
- Cohort size: 100 public domains (87 reachable 2xx/3xx, 0 skipped by robots.txt, 13 WAF/timeout/error)
- Dataset SHA-256: `0b61ec3a72802e7b4af2d8d4ecda6d876b5f0309871ea5247e2871f587bbe6ac`

## Key Findings

- Valid `/llms.txt` adoption among reachable sites: **50 / 87 (57%)** (62 returned HTTP 2xx before Markdown/link validation).
- Structured data (JSON-LD) adoption on homepage: **59 / 87 (68%)**.
- AI Search access: **87 / 87 (100%)** allow `OAI-SearchBot`; **87 / 87 (100%)** allow `PerplexityBot`.
- AI Training block rate: **1 / 87 (1%)** block `GPTBot`; **1** sites explicitly block training (`GPTBot`) while keeping search (`OAI-SearchBot`) open.
- Readiness score average: **85 / 100**; median TTFB: **506 ms** (p90: **928 ms**).

## Category Breakdown

| Category | Reachable / Total | Avg Score | Valid /llms.txt | JSON-LD | OAI-SearchBot Allowed | GPTBot Blocked |
|---|---:|---:|---:|---:|---:|---:|
| SEO & Marketing | 18 / 20 | 87 | 44% | 89% | 100% | 0% |
| AI & Models | 16 / 20 | 85 | 63% | 63% | 100% | 0% |
| Developer & Cloud | 18 / 20 | 91 | 78% | 78% | 100% | 0% |
| Frameworks & CMS | 18 / 20 | 79 | 50% | 44% | 100% | 0% |
| SaaS & Knowledge | 17 / 20 | 84 | 53% | 65% | 100% | 6% |

## 100 / 100 AI & GEO Readiness Cohort

- **llamaindex.ai** (AI & Models) — TTFB 263 ms, JSON-LD: Organization, WebSite
- **fly.io** (Developer & Cloud) — TTFB 338 ms, JSON-LD: Organization, WebSite, SoftwareApplication, Service
- **wordpress.org** (Frameworks & CMS) — TTFB 341 ms, JSON-LD: Organization, WebSite, WebPage
- **nextjs.org** (Frameworks & CMS) — TTFB 353 ms, JSON-LD: SoftwareApplication, WebSite, Organization
- **digitalocean.com** (Developer & Cloud) — TTFB 373 ms, JSON-LD: Organization, WebSite, FAQPage
- **about.gitlab.com** (Developer & Cloud) — TTFB 388 ms, JSON-LD: WebSite, WebPage, Organization, Corporation
- **yoast.com** (SEO & Marketing) — TTFB 396 ms, JSON-LD: WebPage, ImageObject, BreadcrumbList, WebSite
- **datadoghq.com** (Developer & Cloud) — TTFB 411 ms, JSON-LD: WebSite, Organization, Offer, SoftwareApplication
- **netlify.com** (Developer & Cloud) — TTFB 418 ms, JSON-LD: Organization, WebSite, WebPage, BreadcrumbList
- **conductor.com** (SEO & Marketing) — TTFB 419 ms, JSON-LD: Organization, WebSite, WebPage
- **searchenginejournal.com** (SEO & Marketing) — TTFB 421 ms, JSON-LD: Organization, WebSite
- **buffer.com** (SEO & Marketing) — TTFB 424 ms, JSON-LD: Organization
- **sproutsocial.com** (SEO & Marketing) — TTFB 433 ms, JSON-LD: Organization, SoftwareApplication
- **make.com** (SaaS & Knowledge) — TTFB 446 ms, JSON-LD: WebPage, WebSite, Organization
- **semrush.com** (SEO & Marketing) — TTFB 465 ms, JSON-LD: Organization
- **zapier.com** (SaaS & Knowledge) — TTFB 468 ms, JSON-LD: Organization, WebSite, WebPage, SoftwareApplication
- **sanity.io** (Frameworks & CMS) — TTFB 471 ms, JSON-LD: Organization, WebSite
- **planetscale.com** (Developer & Cloud) — TTFB 488 ms, JSON-LD: Organization
- **deepmind.google** (AI & Models) — TTFB 489 ms, JSON-LD: WebPage, Organization
- **evolkov.tech** (SaaS & Knowledge) — TTFB 500 ms, JSON-LD: WebPage, BreadcrumbList, WebSite, Person
- **cursor.com** (AI & Models) — TTFB 504 ms, JSON-LD: Organization, WebSite
- **squarespace.com** (Frameworks & CMS) — TTFB 507 ms, JSON-LD: WebSite, Organization, LocalBusiness, HowTo
- **vercel.com** (AI & Models) — TTFB 510 ms, JSON-LD: Organization, Service, SoftwareApplication
- **together.ai** (AI & Models) — TTFB 530 ms, JSON-LD: Organization, WebSite
- **mistral.ai** (AI & Models) — TTFB 549 ms, JSON-LD: Organization, WebSite
- **replit.com** (AI & Models) — TTFB 557 ms, JSON-LD: WebSite
- **fireworks.ai** (AI & Models) — TTFB 569 ms, JSON-LD: Organization, WebSite
- **elevenlabs.io** (AI & Models) — TTFB 575 ms, JSON-LD: Organization, WebSite, Brand, WebPage
- **calendly.com** (SaaS & Knowledge) — TTFB 606 ms, JSON-LD: Organization, WebSite
- **asana.com** (SaaS & Knowledge) — TTFB 618 ms, JSON-LD: Organization, WebSite, BreadcrumbList
- **stripe.com** (Developer & Cloud) — TTFB 644 ms, JSON-LD: WebSite, Organization
- **railway.com** (Developer & Cloud) — TTFB 665 ms, JSON-LD: Organization, WebSite, SoftwareApplication, Service
- **hubspot.com** (SEO & Marketing) — TTFB 673 ms, JSON-LD: Organization, WebSite, WebPage, Product
- **render.com** (Developer & Cloud) — TTFB 721 ms, JSON-LD: Organization, WebSite, SoftwareApplication
- **postman.com** (Developer & Cloud) — TTFB 756 ms, JSON-LD: Organization, ItemList
- **monday.com** (SaaS & Knowledge) — TTFB 760 ms, JSON-LD: Organization, SoftwareApplication, WebSite, WebPage
- **similarweb.com** (SEO & Marketing) — TTFB 1037 ms, JSON-LD: WebPage, WebSite, Organization
- **dropbox.com** (SaaS & Knowledge) — TTFB 1040 ms, JSON-LD: BreadcrumbList, SoftwareApplication, Organization

## Split AI Policy Sites (Block GPTBot Training, Allow OAI-SearchBot)

- loom.com (SaaS & Knowledge) — Score 80/100, /llms.txt: missing

## Full Domain Results

| Domain | Category | Status | Score | /llms.txt | JSON-LD Types | OAI-SearchBot | GPTBot | TTFB ms |
|---|---|---|---:|---|---|---|---:|
| ahrefs.com | SEO & Marketing | ok | 60 | http 404 | none | allowed | allowed | 490 |
| semrush.com | SEO & Marketing | ok | 100 | valid | Organization | allowed | allowed | 465 |
| moz.com | SEO & Marketing | ok | 80 | http 404 | WebPage, Organization, BreadcrumbList | allowed | allowed | 316 |
| screamingfrog.co.uk | SEO & Marketing | http_403 | 20 | - | none | - | - | 774 |
| sitebulb.com | SEO & Marketing | ok | 80 | http 404 | Organization, WebSite | allowed | allowed | 657 |
| searchengineland.com | SEO & Marketing | http_403 | 20 | - | none | - | - | 767 |
| searchenginejournal.com | SEO & Marketing | ok | 100 | valid | Organization, WebSite | allowed | allowed | 421 |
| backlinko.com | SEO & Marketing | ok | 80 | http 404 | WebPage, ImageObject, WebSite | allowed | allowed | 438 |
| detailed.com | SEO & Marketing | ok | 80 | http 404 | CollectionPage, BreadcrumbList, WebSite | allowed | allowed | 264 |
| yoast.com | SEO & Marketing | ok | 100 | valid | WebPage, ImageObject, BreadcrumbList | allowed | allowed | 396 |
| rankmath.com | SEO & Marketing | ok | 80 | http 404 | Organization, WebSite, ImageObject | allowed | allowed | 458 |
| majestic.com | SEO & Marketing | ok | 80 | http 200 | Organization | allowed | allowed | 419 |
| similarweb.com | SEO & Marketing | ok | 100 | valid | WebPage, WebSite, Organization | allowed | allowed | 1037 |
| hubspot.com | SEO & Marketing | ok | 100 | valid | Organization, WebSite, WebPage | allowed | allowed | 673 |
| mailchimp.com | SEO & Marketing | ok | 80 | http 200 | Organization, WebSite, Service | allowed | allowed | 511 |
| buffer.com | SEO & Marketing | ok | 100 | valid | Organization | allowed | allowed | 424 |
| sproutsocial.com | SEO & Marketing | ok | 100 | valid | Organization, SoftwareApplication | allowed | allowed | 433 |
| hootsuite.com | SEO & Marketing | ok | 60 | http 200 | none | allowed | allowed | 540 |
| contentkingapp.com | SEO & Marketing | ok | 80 | http 200 | Organization, WebSite, WebPage | allowed | allowed | 963 |
| conductor.com | SEO & Marketing | ok | 100 | valid | Organization, WebSite, WebPage | allowed | allowed | 419 |
| openai.com | AI & Models | ok | 60 | http 404 | none | allowed | allowed | 462 |
| anthropic.com | AI & Models | ok | 60 | http 404 | none | allowed | allowed | 340 |
| perplexity.ai | AI & Models | http_403 | 20 | - | none | - | - | 181 |
| deepmind.google | AI & Models | ok | 100 | valid | WebPage, Organization | allowed | allowed | 489 |
| mistral.ai | AI & Models | ok | 100 | valid | Organization, WebSite | allowed | allowed | 549 |
| huggingface.co | AI & Models | ok | 60 | http 404 | none | allowed | allowed | 281 |
| cohere.com | AI & Models | ok | 80 | http 200 | Organization | allowed | allowed | 557 |
| x.ai | AI & Models | http_403 | 20 | - | none | - | - | 219 |
| cursor.com | AI & Models | ok | 100 | valid | Organization, WebSite | allowed | allowed | 504 |
| replit.com | AI & Models | ok | 100 | valid | WebSite | allowed | allowed | 557 |
| vercel.com | AI & Models | ok | 100 | valid | Organization, Service, SoftwareApplication | allowed | allowed | 510 |
| elevenlabs.io | AI & Models | ok | 100 | valid | Organization, WebSite, Brand | allowed | allowed | 575 |
| runwayml.com | AI & Models | ok | 80 | valid | none | allowed | allowed | 899 |
| midjourney.com | AI & Models | http_403 | 20 | - | none | - | - | 711 |
| stability.ai | AI & Models | unreachable | 20 | - | none | - | - | - |
| together.ai | AI & Models | ok | 100 | valid | Organization, WebSite | allowed | allowed | 530 |
| groq.com | AI & Models | ok | 60 | http 404 | none | allowed | allowed | 258 |
| fireworks.ai | AI & Models | ok | 100 | valid | Organization, WebSite | allowed | allowed | 569 |
| langchain.com | AI & Models | ok | 60 | http 404 | none | allowed | allowed | 460 |
| llamaindex.ai | AI & Models | ok | 100 | valid | Organization, WebSite | allowed | allowed | 263 |
| github.com | Developer & Cloud | ok | 80 | valid | none | allowed | allowed | 517 |
| about.gitlab.com | Developer & Cloud | ok | 100 | valid | WebSite, WebPage, Organization | allowed | allowed | 388 |
| cloudflare.com | Developer & Cloud | ok | 80 | valid | none | allowed | allowed | 682 |
| stripe.com | Developer & Cloud | ok | 100 | valid | WebSite, Organization | allowed | allowed | 644 |
| supabase.com | Developer & Cloud | ok | 80 | valid | none | allowed | allowed | 629 |
| netlify.com | Developer & Cloud | ok | 100 | valid | Organization, WebSite, WebPage | allowed | allowed | 418 |
| render.com | Developer & Cloud | ok | 100 | valid | Organization, WebSite, SoftwareApplication | allowed | allowed | 721 |
| fly.io | Developer & Cloud | ok | 100 | valid | Organization, WebSite, SoftwareApplication | allowed | allowed | 338 |
| railway.com | Developer & Cloud | ok | 100 | valid | Organization, WebSite, SoftwareApplication | allowed | allowed | 665 |
| planetscale.com | Developer & Cloud | ok | 100 | valid | Organization | allowed | allowed | 488 |
| neon.tech | Developer & Cloud | ok | 80 | http 200 | Organization | allowed | allowed | 705 |
| sentry.io | Developer & Cloud | ok | 80 | http 200 | WebPage, Organization | allowed | allowed | 928 |
| datadoghq.com | Developer & Cloud | ok | 100 | valid | WebSite, Organization, Offer | allowed | allowed | 411 |
| linear.app | Developer & Cloud | ok | 80 | valid | none | allowed | allowed | 673 |
| figma.com | Developer & Cloud | rejected_or_error | 0 | - | none | - | - | - |
| postman.com | Developer & Cloud | ok | 100 | valid | Organization, ItemList | allowed | allowed | 756 |
| docker.com | Developer & Cloud | ok | 80 | http 404 | Corporation, WebSite, WebPage | allowed | allowed | 506 |
| hashicorp.com | Developer & Cloud | http_429 | 20 | - | none | - | - | 222 |
| digitalocean.com | Developer & Cloud | ok | 100 | valid | Organization, WebSite, FAQPage | allowed | allowed | 373 |
| aws.amazon.com | Developer & Cloud | ok | 80 | http 404 | Event, VideoObject, ItemList | allowed | allowed | 471 |
| developer.mozilla.org | Frameworks & CMS | ok | 60 | http 404 | none | allowed | allowed | 915 |
| web.dev | Frameworks & CMS | ok | 80 | http 404 | Article, Organization, WebSite | allowed | allowed | 1108 |
| astro.build | Frameworks & CMS | ok | 60 | http 404 | none | allowed | allowed | 506 |
| nextjs.org | Frameworks & CMS | ok | 100 | valid | SoftwareApplication, WebSite, Organization | allowed | allowed | 353 |
| react.dev | Frameworks & CMS | ok | 80 | valid | none | allowed | allowed | 381 |
| vuejs.org | Frameworks & CMS | ok | 80 | valid | none | allowed | allowed | 278 |
| svelte.dev | Frameworks & CMS | ok | 80 | valid | none | allowed | allowed | 313 |
| angular.dev | Frameworks & CMS | ok | 60 | http 200 | none | allowed | allowed | 210 |
| tailwindcss.com | Frameworks & CMS | ok | 60 | http 404 | none | allowed | allowed | 585 |
| wordpress.org | Frameworks & CMS | ok | 100 | valid | Organization, WebSite, WebPage | allowed | allowed | 341 |
| shopify.com | Frameworks & CMS | ok | 80 | valid | none | allowed | allowed | 558 |
| webflow.com | Frameworks & CMS | ok | 80 | missing | Organization, WebSite, SoftwareApplication | allowed | allowed | 1123 |
| framer.com | Frameworks & CMS | ok | 80 | valid | none | allowed | allowed | 668 |
| ghost.org | Frameworks & CMS | ok | 80 | http 404 | WebSite | allowed | allowed | 279 |
| wix.com | Frameworks & CMS | unreachable | 40 | - | none | - | - | - |
| squarespace.com | Frameworks & CMS | ok | 100 | valid | WebSite, Organization, LocalBusiness | allowed | allowed | 507 |
| drupal.org | Frameworks & CMS | ok | 60 | http 404 | none | allowed | allowed | 1318 |
| sanity.io | Frameworks & CMS | ok | 100 | valid | Organization, WebSite | allowed | allowed | 471 |
| strapi.io | Frameworks & CMS | ok | 80 | http 404 | Organization, WebSite, WebPage | allowed | allowed | 345 |
| contentful.com | Frameworks & CMS | http_429 | 20 | - | none | - | - | 224 |
| notion.so | SaaS & Knowledge | ok | 80 | http 200 | Organization, WebSite, SoftwareApplication | allowed | allowed | 1310 |
| slack.com | SaaS & Knowledge | ok | 80 | valid | none | allowed | allowed | 365 |
| atlassian.com | SaaS & Knowledge | unreachable | 40 | - | none | - | - | - |
| asana.com | SaaS & Knowledge | ok | 100 | valid | Organization, WebSite, BreadcrumbList | allowed | allowed | 618 |
| monday.com | SaaS & Knowledge | ok | 100 | valid | Organization, SoftwareApplication, WebSite | allowed | allowed | 760 |
| airtable.com | SaaS & Knowledge | ok | 60 | http 404 | none | allowed | allowed | 587 |
| miro.com | SaaS & Knowledge | ok | 60 | http 404 | none | allowed | allowed | 1114 |
| canva.com | SaaS & Knowledge | http_403 | 20 | - | none | - | - | 690 |
| dropbox.com | SaaS & Knowledge | ok | 100 | valid | BreadcrumbList, SoftwareApplication, Organization | allowed | allowed | 1040 |
| zoom.com | SaaS & Knowledge | ok | 80 | http 404 | Corporation, WebSite, WebPage | allowed | allowed | 380 |
| intercom.com | SaaS & Knowledge | ok | 80 | valid | none | allowed | allowed | 942 |
| zendesk.com | SaaS & Knowledge | ok | 80 | http 200 | Corporation, SoftwareApplication, WebSite | allowed | allowed | 518 |
| salesforce.com | SaaS & Knowledge | ok | 60 | http 200 | none | allowed | allowed | 858 |
| zapier.com | SaaS & Knowledge | ok | 100 | valid | Organization, WebSite, WebPage | allowed | allowed | 468 |
| make.com | SaaS & Knowledge | ok | 100 | valid | WebPage, WebSite, Organization | allowed | allowed | 446 |
| loom.com | SaaS & Knowledge | ok | 80 | http 200 | Corporation | allowed | blocked | 359 |
| calendly.com | SaaS & Knowledge | ok | 100 | valid | Organization, WebSite | allowed | allowed | 606 |
| grammarly.com | SaaS & Knowledge | ok | 60 | http 404 | none | allowed | allowed | 583 |
| stackoverflow.com | SaaS & Knowledge | http_403 | 20 | - | none | - | - | 448 |
| evolkov.tech | SaaS & Knowledge | ok | 100 | valid | WebPage, BreadcrumbList, WebSite | allowed | allowed | 500 |

## Methodology & Reproducibility

- User-Agent: `ReproleafBenchmarkBot/2.0 (+https://evolkov.tech/tools/geo-benchmark-leaderboard)`
- Rule: Ethical public landing probe (/robots.txt, /, /llms.txt), <=1 req/2s per domain, SSRF guarded.
- Command: `npx reproleaf benchmark https://example.com --allow-network` or batch dataset runner with `runEthicalBenchmark`.
