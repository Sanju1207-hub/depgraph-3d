# Codebase X-Ray 3D

Client-side dependency explorer for TypeScript and JavaScript repositories. A short intro overlays the live 35-file sample graph; skip it with the button, Enter, or Escape. It appears once per tab session. The graph stays full-screen while compact controls and the inspector float above it.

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

Use **Token** to save a GitHub Personal Access Token in `sessionStorage` for the current browser session. It is sent only to GitHub API/raw requests initiated by **Analyze**, enabling private repository access and authenticated API limits. Clear the field and save to remove it.

## Controls

- Click a node to open its inspector and focus the graph. Use the import and dependent rows to jump between files.
- Focus **Find file** with `/` or **Ctrl+K**; type to filter, use arrow keys to move, and Enter to focus a file.
- Press **Escape** to clear search, close the token field, or deselect the current file. Press **F** to fit the graph.
- Drag to orbit; scroll to zoom. Pointer movement pauses auto-orbit.
- Use **Cycles only** and **Orphans** in the module map to filter the graph.
- Choose **Sample** to restore the bundled graph.

## Code and impact inspector

Selecting a file opens a three-tab inspector:

- **Overview** shows degrees, deterministic risk, exports, and direct dependencies or dependents.
- **Code** displays the raw cached source, line numbers, syntax highlighting, copy support, clickable resolved imports, and back-navigation.
- **Impact** provides tiered blast-radius waves and an interactive testing checklist for direct and indirect dependents.

Selecting a file or opening **Simulate Edit** affects only the existing in-memory graph. Switching tabs or jumping imports never triggers another GitHub request.

### Workspace and 3D view

The interface uses IBM Plex Sans, JetBrains Mono, ink-charcoal depth, and a restrained amber accent. Compact matte controls leave the graph full-screen. The spatial scene uses exponential fog, a procedural studio environment, calibrated directional lighting, force-directed relaxation, a low-opacity orientation grid, and architectural node meshes. Selection rings, cycle emphasis, and blast-radius signals stay crisp. Reduced-motion preferences disable camera auto-orbit, particle drift, and edge pulses.

The WebGL capability check runs before the renderer is lazy-loaded. If WebGL is unavailable, the graph fails to initialize, or its context is lost, the app explains the issue and offers a retry plus a selectable 2D file/dependency summary. The repository inspector remains available from that list.

## Code organization

- `src/components/GraphCanvas.tsx` checks WebGL before mounting the renderer and handles its fallback boundary.
- `src/components/GraphRenderer.tsx` owns the Three.js scene, force graph, and its disposable resources.
- `src/components/TopBar.tsx`, `TokenPopover.tsx`, `Legend.tsx`, and `NodeInspector.tsx` provide the workspace controls.
- `src/hooks/useRepositorySession.ts` manages repository data, request cancellation, errors, and session-only token storage; `useGraphControls.ts` owns graph UI state.
- `src/data/sampleRepository.ts` contains the bundled sample graph source.

The UI supports keyboard submission for repository analysis, inline file search, Escape to clear or deselect, and visible focus rings for interactive controls. Docked panels reflow for smaller viewports.

The Overview tab includes per-file instability (`out-degree / total degree`), module-role labels, and risk. The HUD shows a repository health grade. Use **Copy PR Risk Report** in the Impact tab for a Markdown risk summary with a Tier 1/Tier 2 testing checklist.
