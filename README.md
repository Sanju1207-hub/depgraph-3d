# Codebase X-Ray 3D

Client-side dependency explorer for TypeScript and JavaScript repositories, set in a Kage-inspired midnight-obsidian world. The app opens directly into a 35-file sample graph with one circular dependency and two orphan files.

## Run locally

```sh
npm install
npm run dev
```

Production verification and preview:

```sh
npm run build
npm run preview
```

## Explore a repository

Enter a public GitHub repository as `owner/repo` and choose **Analyze**. The client requests the default branch's recursive Git tree, then fetches at most 200 `.ts`, `.tsx`, `.js`, and `.jsx` files in batches from GitHub's raw content host. `node_modules`, `dist`, `build`, and `.git` are excluded. Repository contents remain in browser memory and are never uploaded to an app server.

### Local folder mode

Choose **Local Folder** to parse a directory entirely in the browser. TypeScript and JavaScript sources are cached locally for the three inspector tabs; dependency folders and build outputs are skipped. No local file contents are uploaded.

### Optional GitHub token

Use the key button to save a GitHub Personal Access Token in `sessionStorage` for the current browser session. It is sent only to GitHub API/raw requests initiated by **Analyze**, enabling private repository access and authenticated API limits. Clear the field and save to remove it.

## Controls

- Click a node to open its inspector and focus the graph. Use the import and dependent rows to jump between files.
- Press **Ctrl+K** (or **⌘K**) to search files; press **Escape** to close the inspector and return to the overview.
- Drag to orbit and zoom with the mouse wheel. User interaction pauses Auto-Orbit.
- Use **Circular loops only** and **Show orphans** in the legend to filter the graph.
- Choose **Sample Repo** at any time to restore the bundled example.
- Select chapters I–V along the bottom to tour entry points, core hubs, dependency flows, cycles/orphans, and free exploration. The chapter rail also advances with the mouse wheel while hovered.
- Move the pointer for subtle camera parallax; drag to orbit and zoom with the mouse wheel over the graph.

## Code and impact inspector

Selecting a file opens a three-tab inspector:

- **Overview** shows degrees, deterministic risk, exports, and direct dependencies or dependents.
- **Code** displays the raw cached source, line numbers, syntax highlighting, copy support, clickable resolved imports, and back-navigation.
- **Impact** provides tiered blast-radius waves and an interactive testing checklist for direct and indirect dependents.

Selecting a file or opening **Simulate Edit** affects only the existing in-memory graph. Switching tabs or jumping imports never triggers another GitHub request.

The spatial scene layers exponential fog, moonlit and indigo fill lighting, warm hub lanterns, architectural node meshes, animated mist/embers, restrained bloom, and an obsidian reflector ground plane with procedural ripples. Reduced-motion preferences disable ambient particle drift and shorten camera flights.

The Overview tab includes per-file instability (`out-degree / total degree`), module-role labels, and risk. The HUD shows a repository health grade. Use **Copy PR Risk Report** in the Impact tab for a Markdown risk summary with a Tier 1/Tier 2 testing checklist.
