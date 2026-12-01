# Reproleaf SEO & GEO Inspector Privacy Policy

Reproleaf SEO & GEO Inspector runs strictly on demand when opened by the user.

- **Permissions:** Uses `activeTab` and `scripting` to read the DOM and apply user-triggered page/SERP highlights in the currently focused tab only after a click, `sidePanel` to dock the inspector in Chrome's side panel, and `storage` (`chrome.storage.session` for active-tab popup/side-panel handoff plus `chrome.storage.local` strictly on-device for user-clicked Saved URLs bookmarks and Local Search Simulator preferences). Zero `<all_urls>` or `host_permissions` are requested, and zero persistent background workers run.
- **Same-Origin GEO Probe:** Clicking Check `/robots.txt` & `/llms.txt` inside the AI & GEO tab runs a same-origin read inside the active tab without contacting any external server.
- **Data Handling:** Page title, metadata, headings, links, images, JSON-LD, Social tags, Saved URLs, Search tools preferences, and SERP results stay strictly inside your local browser profile and memory until explicitly copied to the clipboard by you. Zero analytics, cookies, or tracking servers are contacted.
- **Web Handoff:** Clicking Open in `evolkov.tech` copies the local JSON packet to the clipboard and opens a clean tool URL without embedding draft text, HTML, or findings in query parameters.
