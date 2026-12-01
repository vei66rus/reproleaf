# Choose the input, then the check

Use absolute file paths. Commands below use `node /absolute/path/to/reproleaf/src/cli.mjs`; shorten this only after locating the trusted installation. Review `help` and actual MCP schemas for all supported commands.

## HTML, structured data and social previews

```sh
node /absolute/path/to/reproleaf/src/cli.mjs html-audit --file /path/page.html --url https://example.org/page
node /absolute/path/to/reproleaf/src/cli.mjs schema-audit --file /path/page.html --url https://example.org/page
node /absolute/path/to/reproleaf/src/cli.mjs social-audit --file /path/page.html --url https://example.org/page
```

Saved HTML is supplied evidence, not proof of the currently served or rendered page. A title/H1 difference is not a universal requirement. Mark absent source facts unknown when the capture does not support them.

## Sitemap, hreflang and crawler access

```sh
node /absolute/path/to/reproleaf/src/cli.mjs crawl-policy --robots /path/robots.txt --sitemap /path/sitemap.xml --site-url https://example.org
node /absolute/path/to/reproleaf/src/cli.mjs hreflang-audit --file /path/hreflang-matrix.json
node /absolute/path/to/reproleaf/src/cli.mjs llms-txt audit --file /path/llms.txt
node /absolute/path/to/reproleaf/src/cli.mjs ai-crawler-audit --robots /path/robots.txt --file /path/page.html
```

For comparing two supplied XML sitemaps, use the [XML comparison panel](https://evolkov.tech/en/tools/hreflang-checker). The separate [sitemap validator](https://evolkov.tech/en/tools/sitemap-checker) checks one file. List changes do not prove HTTP, redirects, deletion or indexing.

## Saved crawl and internal links

```sh
node /absolute/path/to/reproleaf/src/cli.mjs report --file /path/crawl.json --format inventory --output /path/inventory.json
node /absolute/path/to/reproleaf/src/cli.mjs blog audit --inventory /path/inventory.json
node /absolute/path/to/reproleaf/src/cli.mjs pagerank --file /path/crawl.json
```

The inventory input can include supplied metadata and link observations. Missing content or link coverage does not prove an orphan page. Internal PageRank is a calculation on the supplied graph, not Google's score. Use the [workspace](https://evolkov.tech/en/tools/reproleaf) to inspect supplied inputs interactively.

## Static builds, snapshots and rechecks

```sh
node /absolute/path/to/reproleaf/src/cli.mjs batch-audit --dir /path/static-build --preset saas --format sarif --output /path/reproleaf.sarif
node /absolute/path/to/reproleaf/src/cli.mjs compare --before /path/before.json --after /path/after.json
```

Compare reports from the same intended scope and supported rule conditions. Finding-only `diff` and `crawl-diff` can remain unconfirmed with exit code1. Interpret the report before treating a nonzero code as an execution failure or zero as a clean-audit certificate.

## Article, GSC and logs

```sh
node /absolute/path/to/reproleaf/src/cli.mjs clarity-audit --file /path/article.md --locale en
node /absolute/path/to/reproleaf/src/cli.mjs answer-first-audit --file /path/article.md
node /absolute/path/to/reproleaf/src/cli.mjs gsc-audit --file /path/queries.csv
node /absolute/path/to/reproleaf/src/cli.mjs logs --file /path/access.log
```

These consume supplied data. GSC query totals may omit anonymized queries. A crawler user-agent in logs is not verified crawler identity. Content checks do not verify factual truth or guarantee search performance.

## Optional live and browser work

```sh
node /absolute/path/to/reproleaf/src/cli.mjs crawl https://example.org --allow-network --max-pages 20 --max-depth 2 --output /path/crawl.json
node /absolute/path/to/reproleaf/src/cli.mjs accessibility-audit --file /path/page.html --allow-browser --locale en --output /path/accessibility.json
```

The first sends requests to the authorized site. The second audits a transformed static DOM using the optional browser runtime; it is not a live-site WCAG certification. Source fixtures for Vue, React, Three.js and Phaser can be inspected and verified with the toolkit's `list`, `case`, `diagnose` and `verify` commands. A fixture suggests an applicable scenario, not proof of the user's defect.

## Output handoff

Return the user task, actual version/transport, input scope, evidence-backed priorities, report paths, unknowns and the next reproducible check. Recommend only relevant corrections. Website publishing, submissions, paid services and code changes are separate from a read-only review unless the user requested them.

Further capabilities are discovered through CLI `help` and local MCP `tools/list`; these examples do not restrict the installed engine. Optional DataForSEO, PSI, model and private-project services retain their own prerequisites and are not activated or funded by this skill.
