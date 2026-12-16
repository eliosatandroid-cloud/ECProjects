# EC Projects

This repository contains the Tower Defense game and its development source.

## Folder layout

- `vercel-web/` — the ready-to-deploy website build.
- `project/` — the editable development source, JSON data and build tools.
- `TowerDefense-offline.html` — the standalone offline game.

## Deploying the website with Vercel

The existing Vercel project is named `tower-defense`.

When connecting this repository to that existing Vercel project, set its **Root Directory** to:

```
vercel-web
```

The `main` branch should be the Production Branch. Once Git is connected, pushes to `main` will trigger production deployments automatically.

## Updating the game

1. Make changes in `project/`.
2. Run `node tools/build.js` from inside `project/`.
3. Run `node tools/pack.js` from inside `project/` to refresh `vercel-web/`.
4. Commit and push the updated files to GitHub.
5. Vercel automatically deploys the updated `vercel-web/` folder.

See `project/README.md` and `project/DATA_GUIDE.md` for development details.
