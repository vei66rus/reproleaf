# Install the full source toolkit

Prerequisites: Node.js 22 or newer, npm, Git, network access to GitHub and the dependency registry, and a local shell. Windows, macOS and Linux use the same Node script. A browser-only chat cannot host a local stdio process.

Run the supplied standalone installer after replacing the destination with an absolute new directory:

```sh
node install-reproleaf.mjs --dir "/absolute/path/to/reproleaf"
```

Agensi delivers scripts as text. Write `scripts/install-reproleaf.mjs` unchanged to a temporary `.mjs` file and run that file. The installer has no dependency on another skill file. Do not expect a sibling asset directory to exist in the temporary location.

Install all development dependencies and build the browser/WordPress workspace:

```sh
node install-reproleaf.mjs --dir "/absolute/path/to/reproleaf" --full
```

Add the optional Chromium runtime for browser checks:

```sh
node install-reproleaf.mjs --dir "/absolute/path/to/reproleaf" --browser
```

Browser installation downloads additional software and may need OS libraries on Linux. Obtain the user's authorization for those system changes separately. Do not run an elevated browser dependency installer automatically. If the browser cannot start, report the missing prerequisite rather than claiming the check passed.

The installer checks out commit `fe4556508b1343e2ade507a422ae42d7c6856ed3`, verifies package version2.3.1, and uses `npm ci --ignore-scripts`. It does not claim an npm registry package exists. It refuses an existing destination and leaves a failed partial installation in its newly created directory for inspection; it never deletes another installation.

## Verify and run

```sh
node "/absolute/path/to/reproleaf/src/cli.mjs" help
node "/absolute/path/to/reproleaf/src/cli.mjs" html-audit --file "/absolute/path/to/page.html"
node "/absolute/path/to/reproleaf/src/mcp.mjs"
```

The last command runs a persistent stdio MCP server. Configure the client to launch it; do not leave a second manual server running for the same configuration.

For clients accepting an `mcpServers` JSON object, merge this entry into the existing configuration rather than overwriting it:

```json
{
  "mcpServers": {
    "reproleaf": {
      "command": "node",
      "args": ["/absolute/path/to/reproleaf/src/mcp.mjs"]
    }
  }
}
```

For Codex, the equivalent entry in `~/.codex/config.toml` is:

```toml
[mcp_servers.reproleaf]
command = "node"
args = ["/absolute/path/to/reproleaf/src/mcp.mjs"]
```

Use forward slashes or correctly escaped backslashes in Windows JSON paths. If the client cannot find Node, use the verified absolute Node executable path. Changing client settings requires the user's request; this skill does not edit global settings automatically.

Reconnect the client, inspect the actual `tools/list`, and run one applicable supplied-input check. Local unrestricted stdio 2.3.1 advertises 51 tools; restricted mode and the public HTTPS gateway have different boundaries. Tool discovery does not prove every optional dependency or private-project integration is configured.

To check the installation without any live URL or paid service, write the supplied `scripts/check-install.mjs` unchanged to its own temporary file and run:

```sh
node check-install.mjs --dir "/absolute/path/to/reproleaf"
```

It tests CLI output, the MCP handshake, full local tool discovery and a supplied synthetic canonical conflict. It does not require other package files and does not inspect the user's project.

The source includes integration code for WordPress, Chrome and VS Code. Installing the CLI does not activate those integrations in another application. Follow their source instructions or use the existing browser workspace. GitHub Actions tests also require building the WordPress workspace before the release-contract test; this preparation does not change the engine version.
