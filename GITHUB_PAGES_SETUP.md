# Publish Luma with GitHub Pages

Luma is a static, local-first app, so GitHub Pages can host it without a backend or database.

## One-time setup

1. Sign in to GitHub and create a **public** repository, for example `luma-asset-intelligence`.
2. Upload the contents of this folder to the repository, including `.github/workflows/deploy-pages.yml`.
   - Do not upload real `.env` files or private exports.
   - `quoteloop.sqlite3` is ignored and is not needed by the app.
3. Commit the files to the `main` branch.
4. Open the repository's **Actions** tab and wait for **Deploy Luma to GitHub Pages** to finish.
5. Open **Settings → Pages** and confirm the source is **GitHub Actions** if GitHub asks.
6. GitHub will show the public URL, normally:
   `https://YOUR-GITHUB-USERNAME.github.io/REPOSITORY-NAME/`

Open that HTTPS URL on the phone. On iPhone, use Safari → Share → Add to Home Screen. On Android, use Chrome → menu → Install app.

The GitHub repository contains the app code, not the user's inventory. Inventory, wishlist, and resale records remain in each browser's localStorage and are not uploaded to GitHub.
