# Codebase X-Ray 3D

Client-side dependency explorer for TypeScript and JavaScript repositories. The app opens directly into a 35-file sample graph with one circular dependency and two orphan files.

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

Enter a public GitHub repository as `owner/repo` and choose **Analyze**. The client requests the default branch's recursive Git tree, then fetches at most 200 `.ts`, `.tsx`, `.js`, and `.jsx` files in batches. `node_modules` and `dist` are excluded. GitHub's unauthenticated API rate limits apply; no repository content is sent to a server operated by this app.

## Controls

- Click a node to open its inspector and focus the graph. Use the import and dependent rows to jump between files.
- Press **Ctrl+K** (or **⌘K**) to search files; press **Escape** to close the inspector and return to the overview.
- Drag to orbit and zoom with the mouse wheel. User interaction pauses Auto-Orbit.
- Use **Circular loops only** and **Show orphans** in the legend to filter the graph.
- Choose **Sample Repo** at any time to restore the bundled example.

## Code and impact inspector

Selecting a file opens a three-tab inspector:

- **Overview** shows degrees, deterministic risk, exports, and direct dependencies or dependents.
- **Code** displays the raw cached source, line numbers, syntax highlighting, copy support, clickable resolved imports, and back-navigation.
- **Impact** provides tiered blast-radius waves and an interactive testing checklist for direct and indirect dependents.

Selecting a file or opening **Simulate Edit** affects only the existing in-memory graph. Switching tabs or jumping imports never triggers another GitHub request.
