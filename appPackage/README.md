# Teams app package

This folder holds the files Microsoft Teams needs to **sideload / install** nanoclaw.
The bot *code* lives in `../src`; this package is what points a Teams tenant at that running bot.

## Contents

| File | Status | What it is |
|---|---|---|
| `manifest.json` | ✅ provided (templated) | Teams app manifest, schema v1.29, personal-scope bot |
| `color.png` | ⬜ **you add** | 192×192 full-color app icon |
| `outline.png` | ⬜ **you add** | 32×32 transparent outline icon |

## Before you zip

1. Replace `${{BOT_ID}}` in `manifest.json` with the **Microsoft App ID** of your Azure Bot
   (the same value used as `CLIENT_ID`). This is the only required token.
2. (Optional) change the `id` GUID if you want a fresh Teams app identity, and edit the
   `developer` URLs.
3. Drop in `color.png` (192×192) and `outline.png` (32×32, transparent).

## Build the installable package

```bash
cd appPackage
zip -j ../appPackage.zip manifest.json color.png outline.png
```

Then in Teams: **Apps → Manage your apps → Upload an app → Upload a custom app** and pick
`appPackage.zip`. (Custom-app upload must be enabled for your tenant / Microsoft 365 dev tenant.)

> The bot must already be reachable at its messaging endpoint (`https://<host>/api/messages`)
> and registered in Azure Bot Service with that endpoint before the uploaded app can respond.
> See the root `README.md` → "Owner-only Azure/M365 setup".
