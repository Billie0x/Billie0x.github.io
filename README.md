# Billie's Repo

iOS jailbreak tweaks by Billie, for Rootless and RootHide. Add it to Sileo or Zebra:

```
https://Billie0x.github.io
```

| Tweak | What it does |
|---|---|
| [Tuggle](https://github.com/Billie0x/Tuggle) | A pull lamp for your Lock Screen. Tug it to flip a switch. |
| [Swallow](https://github.com/Billie0x/Swallow) | The Dynamic Island swallows the apps you swipe away. |
| [DropletBanner](https://github.com/Billie0x/DropletBanner) | Notifications drip out of the Dynamic Island or notch. |
| [Unsaid](https://github.com/Billie0x/Unsaid) | Slide the backspace key to take words back. |

## Updating a tweak

1. Put the new `.deb` files in `debs/rootless/`, `debs/roothide/` or `debs/rootful/`, and remove the old ones.
2. Add what changed to the Changelog tab in `depictions/native/<package id>/depiction.json`. The version number there updates itself.
3. Push to `main`. GitHub Actions rebuilds the package lists and publishes the site.

## Adding a tweak

Everything except the `.deb` is optional, but this is what gives a tweak its look:

| What | Where |
|---|---|
| Icon, square PNG | `assets/icons/<package id>.png` |
| Banner with the name on it, and one without, 1052 x 592 or larger | `assets/banners/` |
| Name, short description, art and phone for the home page | `tweaks` in `repo.config.json` |
| Page in Sileo and on the web | `depictions/native/<package id>/depiction.json` |
| Banner on the Sileo home page | `sileo-featured.json` |

`depictions/native/com.example.sampletweak` is a small depiction to copy.

Link previews in chats use `assets/banners/share.jpg`.

The home page shows tweaks in the order of `repo.config.json`, and the first four with a `phone` picture stand at the top. A tweak listed there without a `.deb` says "Coming soon" until you add one.

## Artwork

The banners, concept screens and phones are drawn in `design/art.html`. After changing it, run this on Windows:

```powershell
pwsh design/render.ps1
```

## Building locally

```bash
node scripts/build-repo.mjs
```
