/* ==================================================================
   KIDUS KRATIVE · ቅዱስ ክሬቲቭ
   ------------------------------------------------------------------
   👉 THIS IS THE ONLY FILE YOU NEED TO EDIT.
   Replace the placeholder links below with your own phone number,
   social links, photos and videos. Save, refresh the page, done.

   Tips
   - Every link must be inside "quotes" and end with a comma.
   - Photo links should end in .jpg / .jpeg / .png / .webp
   - Video links should end in .mp4 (best for phones).
   - "poster" = the cover picture shown on a video before it plays.
     It's optional, but it makes the page load faster on mobile data.
   - If a link is broken, the box just shows an empty
     [Photo] / [Video] placeholder, so nothing else breaks.
   ================================================================== */

window.SITE = {
  /* ---------- Contact ---------------------------------------------- */
  contact: {
    phone: "+251 900 000 000", // Used by every "Call" button
    telegram: "https://t.me/your_username",
    tiktok: "https://www.tiktok.com/@your_username",
    instagram: "https://www.instagram.com/your_username",
    // Leave a link empty ("") to hide that button.
  },

  /* ---------- Logo (optional) ---------------------------------------
     Leave empty to keep the red "record" logo,
     or paste a link to your own round logo image.                     */
  logo: "",

  /* ---------- Showreel (big video at the top) ---------------------- */
  showreel: {
    video: "https://mdn.github.io/shared-assets/videos/flower.mp4",
    poster: "https://picsum.photos/seed/kidus-showreel/1280/720",
  },

  /* ---------- Filter buttons (in this order) ------------------------
     Every gallery item's "category" must match one of these exactly. */
  categories: ["Wedding", "ሽምግልና", "ክርስትና", "ምርቃት", "School days", "Events"],

  /* ---------- Gallery ----------------------------------------------
     type: "photo" or "video"
     Add as many as you like: the layout repeats automatically.
     Remove a whole { ... }, line to delete an item.                    */
  gallery: [
    {
      type: "video",
      category: "Wedding",
      src: "https://mdn.github.io/shared-assets/videos/friday.mp4",
      poster: "https://picsum.photos/seed/kidus-01/900/1350",
    },
    { type: "photo", category: "Wedding", src: "https://picsum.photos/seed/kidus-02/800/1200" },
    { type: "photo", category: "ሽምግልና", src: "https://picsum.photos/seed/kidus-03/800/1200" },
    { type: "photo", category: "ክርስትና", src: "https://picsum.photos/seed/kidus-04/1400/700" },
    {
      type: "video",
      category: "Events",
      src: "https://mdn.github.io/shared-assets/videos/flower.mp4",
      poster: "https://picsum.photos/seed/kidus-05/800/1300",
    },
    { type: "photo", category: "ምርቃት", src: "https://picsum.photos/seed/kidus-06/1000/700" },
    { type: "photo", category: "Wedding", src: "https://picsum.photos/seed/kidus-07/900/900" },
    { type: "photo", category: "School days", src: "https://picsum.photos/seed/kidus-08/800/800" },
    {
      type: "video",
      category: "ምርቃት",
      src: "https://mdn.github.io/shared-assets/videos/friday.mp4",
      poster: "https://picsum.photos/seed/kidus-09/1000/1000",
    },
    { type: "photo", category: "ክርስትና", src: "https://picsum.photos/seed/kidus-10/800/800" },
    { type: "photo", category: "Events", src: "https://picsum.photos/seed/kidus-11/800/1200" },
    {
      type: "video",
      category: "ሽምግልና",
      src: "https://mdn.github.io/shared-assets/videos/flower.mp4",
      poster: "https://picsum.photos/seed/kidus-12/1200/900",
    },
  ],
};
