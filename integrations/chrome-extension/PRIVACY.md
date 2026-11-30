# Reproleaf SEO & GEO Inspector Privacy Policy

Reproleaf SEO & GEO Inspector runs strictly on demand when opened by the user.

- **Permissions:** Uses `activeTab` and `scripting` to read the DOM of the currently focused tab only after a toolbar click, `sidePanel` to dock the inspector in Chrome's side panel, and `storage` (`chrome.storage.session`) to pass the captured tab snapshot between the popup and side panel in memory during the browser session. Zero `<all_urls>` or `host_permissions` are requested, and zero persistent background workers run.
- **Same-Origin GEO Probe:** Clicking Check `/robots.txt` & `/llms.txt` inside the AI & GEO tab runs a same-origin read inside the active tab without contacting any external server.
- **Data Handling:** Page title, metadata, headings, links, images, JSON-LD, Social tags, and SERP results remain locally inside browser memory until copied to the clipboard by the user. Zero analytics, cookies, or tracking servers are contacted.
- **Web Handoff:** Clicking Open in `evolkov.tech` copies the local JSON packet to the clipboard and opens a clean tool URL without embedding draft text, HTML, or findings in query parameters.
