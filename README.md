# Free Sileo APT Repository

A **100% free** Sileo repository template supporting:

- **All Jailbreak Architectures:**
  - **Rootless** (`iphoneos-arm64`) → `debs/rootless/`
  - **RootHide** (`iphoneos-arm64e`) → `debs/roothide/`
  - **Rootful** (`iphoneos-arm`) → `debs/rootful/`
- **Depictions:** Sileo Native Depictions (JSON) + matching Web Depictions (HTML)
- **Featured Banners:** `sileo-featured.json` + generated `CydiaIcon.png` and banner
- **Automated Builds:** Pure Node.js APT index builder (`scripts/build-repo.mjs`) that generates `Packages`, `Packages.gz`, `Packages.bz2`, `Packages.xz`, `Packages.zst`, `Release`, and `repo.json`
- **Free Hosting:** Ready for **GitHub Pages** (automatic via GitHub Actions) and **Cloudflare Pages** (`_headers`)

---

## Quick Free Setup (GitHub Pages — 5 Minutes)

1. **Create a free GitHub account** at github.com if you don't have one.
2. **Create a new public repository** named `Billie0x.github.io` (must match `<your-github-username>.github.io` for a root user site).
3. **Update `repo.config.json`** with your real email/maintainer details (configured for `https://Billie0x.github.io`) in:
   - `repo.config.json`
   - `sileo-featured.json`
   - `depictions/native/com.example.sampletweak/depiction.json` (or remove the sample)
4. **Upload/push all files** in this folder to the `main` branch of your GitHub repo.
5. **Enable GitHub Pages:**
   - Go to **Settings → Pages**
   - Under **Build and deployment → Source**, choose **GitHub Actions**
6. Your repo is live for free at:
   ```
   https://Billie0x.github.io
   ```
   Open it on your iPhone and tap **Add to Sileo**!

---

## Adding Packages (`.deb` files)

1. Drop your `.deb` file into the matching folder:
   - `debs/rootless/` (`iphoneos-arm64`)
   - `debs/roothide/` (`iphoneos-arm64e`)
   - `debs/rootful/` (`iphoneos-arm`)
2. *(Optional)* Add a Sileo native depiction by copying:
   ```
   depictions/native/com.example.sampletweak/depiction.json
   ```
   to:
   ```
   depictions/native/<your.package.id>/depiction.json
   ```
3. Push to GitHub. GitHub Actions automatically rebuilds `Packages*` and `Release` (including `.gz`, `.bz2`, `.xz`, `.zst`) and redeploys for free.

---

## Building Locally

If you want to test locally before pushing:

```bash
node scripts/build-repo.mjs
```

To regenerate the icon and featured banner:

```bash
node scripts/generate-assets.mjs
```
