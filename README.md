# Kidus Krative (ቅዱስ ክሬቲቭ) — showcase website

A light, phone-first page. Customers see photos and videos fast, then call to book.
Vite + React + TypeScript. Plain CSS. Builds to plain files for Netlify or Cloudflare Pages.

## Folders (short)

| Where | What |
| --- | --- |
| `My Website/` | The client's ORIGINAL photos, videos and logo. **Never changed. Never in git.** |
| `public/media/` | Small web copies. Made by the script. Do not edit by hand. |
| `scripts/media.config.json` | The list of what to show. Edit this. |
| `scripts/optimize.mjs` | Makes the small copies + `src/data/media.json`. |
| `src/config.ts` | Phone, Telegram, TikTok, Instagram. Edit this. |
| `dist/` | The finished site (after `npm run build`). |

## Run it on your PC

```powershell
npm install
npm run dev
```

## See it on your phone

1. PC and phone on the **same Wi-Fi**.
2. Run `npm run dev` (it already uses `vite --host`).
3. In the phone browser open the **Network** address it prints, like `http://192.168.1.5:5173`.
4. If it does not open: Windows may ask "allow Node.js on private networks". Click **Allow**.

## Fill in the contacts

Open `src/config.ts`. Replace every `'TODO'`.
`npm run build` warns you if one is still TODO.

## Add new photos or videos

1. **Drop** the file in the right folder inside `My Website/` (for example `My Website/Photo/Wedding/`).
2. **Add** its path to `"include"` in `scripts/media.config.json`.
   - The order in that list is the order on the page. Mix the categories for a nice look.
   - A whole folder works too: `"Photo/Wedding/*"`.
   - A NEW folder needs a category line in `"folderCategories"`, like `"Photo/Graduation": "graduation"`.
   - Categories: `wedding`, `shimgilina`, `christening`, `graduation`, `school`, `events`.
3. **Run** `npm run optimize`. It only does new or changed files.
4. **Build** with `npm run build`, then upload (see below).

Other commands:

```powershell
npm run optimize -- --force   # redo every file
npm run optimize -- --prune   # delete web copies that are no longer used
npm run inspect               # list what is in My Website (size, shape, length)
```

A chip (Wedding, ምርቃት …) only shows if it has at least one photo or video.

### Videos need ffmpeg

Photos work without it. Videos need ffmpeg once:

```powershell
winget install Gyan.FFmpeg
```

Then close and reopen the terminal and run `npm run optimize`.
Each video becomes H.264 MP4, max 720p (vertical stays vertical), AAC 128k, with a poster picture from about 1 second in.
Goal: each video under 15 MB. If one is bigger the script first tries a stronger squeeze, then tells you.

### TikTok videos (no ffmpeg, no big files)

You can show a video that is already on your TikTok. Paste its link into `include` in `scripts/media.config.json`.
**Every TikTok needs a category** (wedding, shimgilina, christening, graduation, school, events):

```json
{ "tiktok": "https://www.tiktok.com/@kiduscreative1/video/7688366581423836434", "category": "wedding" }
```

Then run `npm run optimize`. It saves a cover picture and the video file itself into `public/media/`
(about 0.4 to 4 MB per video). The video then plays **on your own site**, not in the TikTok app.
It loads only when someone taps the tile, so the page stays fast. No ffmpeg needed for these.

- Only add videos that are yours (or your client's).
- The link must be one video: `tiktok.com/@name/video/123...`. A short link (`vm.tiktok.com/...`) works too. The video must be public.
- If saving fails (TikTok changes its pages sometimes), the script warns you and uses TikTok's player for that video. That player can send people to the TikTok app.
  Then ask for the original file and add it like a normal video.
- `"saveTiktokVideos": false` in the config turns saving off for new links.
- Needs internet the first time. After that the files are on your PC.
- Cover picture not found? The tile is black and the script tells you. Put a screenshot in your source folder and add `"cover": "TikTok/name.jpg"` to the entry.
- To remove a TikTok, delete its line, run `npm run optimize -- --prune`.

### The showreel

`"showreel"` in `scripts/media.config.json` is the video in the black camera box at the top.
Change the path to change the video.

## Put it online

`npm run build` makes the `dist` folder.

**Easiest (Netlify, free account):** log in first, open https://app.netlify.com/drop and drag the **`dist`** folder onto the page.
(A site dropped without logging in is only temporary.)

After a change: run `npm run build`, then drag `dist` onto **your site's Deploys page**.
Do not use `/drop` again, or you get a second site with a new address.

For the Telegram preview picture, build once with your real address, then upload that:

```powershell
$env:SITE_URL = "https://your-name.netlify.app"; npm run build
```

**With git:** make a NEW git repo for this folder (it sits inside a bigger repo on your Desktop, so run `git init` here first).
`My Website/` is already ignored by `.gitignore`. Push it, then in Netlify: Add new site → Import from Git.
`netlify.toml` already has the settings (build `npm run build`, publish `dist`).

**Cloudflare Pages:** build command `npm run build`, output folder `dist`.

### Link preview (Telegram, WhatsApp)

The share picture is `public/og.jpg`. On Netlify the full address is added automatically at build time.
Telegram remembers old previews. If it shows the wrong one, send the link to `@WebpageBot` to refresh it.

## Good to know

- **Red** `#D7261E` is only used for: the logo dot (if there is no logo file), the REC dot, the small dot on video tiles, and the "Call to book" button.
- **Amharic font:** to keep the page light, the Amharic font only has the letters used on the page (9 KB instead of 190 KB).
  If you ever write NEW Amharic words, add their letters to the `text=` list in **both** Amharic font links in `index.html`.
  Until then those letters use the phone's own Amharic font.
- **Grid:** `src/lib/layout.ts`. "All" repeats the pattern from the design. The last group is closed so there is no empty hole at the bottom.
  Vertical media goes into tall tiles and landscape media into wide tiles.
- Photos in the tiles are at most 960 px wide. The 1600 px size loads only in the full-screen viewer.
- Videos never load until someone taps. Nothing autoplays with sound.
