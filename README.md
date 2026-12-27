# bee-player

A song overlay for OBS that shows what's playing in [Pear Desktop](https://github.com/pear-devs/pear-desktop).

## Use

1. In Pear, enable the **API Server** plugin.
2. Open the bee-player config page, enter Pear's hostname and port, and click **Connect**.
3. Click **Allow** in Pear's dialog.
4. Choose what to show and how it looks, using the preview.
5. Click **Generate URL** and copy it into a new OBS **Browser** source, using the size shown on the page.

To change the overlay later, paste its URL into the config page, edit it, and paste the new URL into OBS.

Keep the overlay URL private: it contains a token that can control your player.

## Develop

```bash
yarn
yarn hak      # dev server
yarn build    # typecheck and build to dist/
yarn lint
```

`dist/` is a static site that works on any host, including from a subpath.

## Deploy

Pushing to `main` deploys to GitHub Pages. Once per repository, set **Settings → Pages → Source** to **GitHub Actions**.
