# Kidus Krative · ቅዱስ ክሬቲቭ

One-page showcase site for Kidus Krative, a photo & video studio in Gondar, Ethiopia.
Plain HTML/CSS/JS: no build step and nothing to install.

## Change your photos, videos and links

Everything you need to edit is in **`content.js`**:

| What | Where in `content.js` |
| --- | --- |
| Phone number (all "Call" buttons) | `contact.phone` |
| Telegram / TikTok / Instagram | `contact.telegram`, `contact.tiktok`, `contact.instagram` |
| Big video at the top | `showreel.video` (+ `showreel.poster` cover image) |
| Gallery photos & videos | `gallery` list |
| Filter buttons | `categories` |
| Your own logo image (optional) | `logo` |

A gallery item looks like this:

```js
{ type: "photo", category: "Wedding", src: "https://link-to-your-photo.jpg" },
{ type: "video", category: "Events",  src: "https://link-to-your-video.mp4", poster: "https://link-to-cover.jpg" },
```

- `category` must match one of the names in `categories`.
- Add as many items as you want; the grid layout repeats automatically.
- You can also put files in this folder (for example `media/wedding-1.jpg`)
  and use `src: "media/wedding-1.jpg"` instead of a web link.
- Keep videos as `.mp4` and fairly small (under about 20 MB) so they load on mobile data.

The placeholder links right now are random photos from picsum.photos and two short
sample clips from MDN, just so you can see the layout. If a link doesn't load, that
box shows an empty `[Photo]` / `[Video]` placeholder instead.

## Preview on your computer

Open `index.html` in a browser, or run a tiny local server from this folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Put it online (free)

**GitHub Pages:** in this repository go to *Settings → Pages*, choose
*Deploy from a branch*, pick the branch and the `/ (root)` folder, and save.
Your site appears at `https://<your-username>.github.io/kdus-creative/` after a minute.

Netlify or Cloudflare Pages also work: just drag this folder in.
