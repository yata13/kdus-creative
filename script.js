/* ==================================================================
   Kidus Krative · page logic
   (You don't need to edit this file: change content.js instead.)
   ================================================================== */
(function () {
  "use strict";

  var SITE = window.SITE || {};
  var contact = SITE.contact || {};
  var categories = SITE.categories || [];
  var items = (SITE.gallery || []).filter(function (it) { return it && it.src; });

  var $ = function (sel) { return document.querySelector(sel); };

  var ICON_IMAGE =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5Z"/></svg>';

  /* ---------------- Contact links ---------------- */

  function phoneHref(phone) {
    var digits = String(phone || "").replace(/[^\d+]/g, "");
    return digits ? "tel:" + digits : "";
  }

  document.querySelectorAll("[data-link]").forEach(function (a) {
    var key = a.getAttribute("data-link");
    var href = key === "phone" ? phoneHref(contact.phone) : contact[key];
    if (!href) {
      a.hidden = true;
      return;
    }
    a.href = href;
    if (key !== "phone") {
      a.target = "_blank";
      a.rel = "noopener";
    }
  });

  /* ---------------- Logo (optional image) ---------------- */

  if (SITE.logo) {
    var logo = $("#logo");
    var logoImg = new Image();
    logoImg.alt = "";
    logoImg.onload = function () {
      logo.innerHTML = "";
      logo.appendChild(logoImg);
    };
    logoImg.src = SITE.logo;
  }

  /* ---------------- Showreel ---------------- */

  var reel = $("#reel");
  var reelPoster = $("#reelPoster");
  var reelVideo = $("#reelVideo");
  var reelPlay = $("#reelPlay");
  var showreel = SITE.showreel || {};

  if (showreel.poster) {
    reelPoster.onload = function () {
      reelPoster.hidden = false;
      reel.classList.add("has-poster");
    };
    reelPoster.onerror = function () {
      reelPoster.hidden = true;
      reel.classList.remove("has-poster");
    };
    reelPoster.src = showreel.poster;
  }

  if (!showreel.video) {
    reelPlay.hidden = true;
  }

  reelPlay.addEventListener("click", function () {
    if (!showreel.video) return;
    if (!reelVideo.src) reelVideo.src = showreel.video;
    if (showreel.poster) reelVideo.poster = showreel.poster;
    reelVideo.hidden = false;
    reel.classList.add("is-playing");
    var p = reelVideo.play();
    if (p && p.catch) p.catch(function () { /* user can press play in the controls */ });
  });

  reelVideo.addEventListener("error", function () {
    reelVideo.hidden = true;
    reel.classList.remove("is-playing");
    reelPlay.hidden = true;
  });

  /* ---------------- Filters ---------------- */

  var filtersEl = $("#filters");
  var current = "All";

  ["All"].concat(categories).forEach(function (name) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = name;
    if (/[ሀ-᎟]/.test(name)) b.lang = "am";
    b.setAttribute("aria-pressed", name === current ? "true" : "false");
    b.addEventListener("click", function () {
      if (current === name) return;
      current = name;
      filtersEl.querySelectorAll(".chip").forEach(function (c) {
        c.setAttribute("aria-pressed", c === b ? "true" : "false");
      });
      renderGallery();
    });
    filtersEl.appendChild(b);
  });

  var ctaCats = $("#ctaCats");
  if (categories.length) ctaCats.textContent = categories.join(" · ");
  $("#year").textContent = new Date().getFullYear();

  /* ---------------- Bento layout ----------------
     The design repeats a 12-tile pattern on a 6-column grid of square
     cells. [columns, rows] for each tile, in groups that fill full rows.
     If a filter leaves a group half full, a simpler layout is used so
     there are never holes.                                              */

  var GROUPS = [
    [[4, 6], [2, 3], [2, 3]],
    [[6, 3]],
    [[3, 5], [3, 2], [3, 3]],
    [[2, 2], [4, 4], [2, 2]],
    [[2, 3], [4, 3]],
  ];
  var PARTIAL = { 1: [[6, 4]], 2: [[3, 4], [3, 4]] };
  var TONES = ["dark", "light", "dark", "light", "dark", "light", "dark", "dark", "light", "light", "light", "dark"];

  function layout(n) {
    var out = [];
    var g = 0;
    while (out.length < n) {
      var group = GROUPS[g % GROUPS.length];
      var left = n - out.length;
      (left >= group.length ? group : PARTIAL[left]).forEach(function (s) { out.push(s); });
      g++;
    }
    return out.slice(0, n);
  }

  /* ---------------- Gallery ---------------- */

  var galleryEl = $("#gallery");
  var visible = [];

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function isAmharic(s) { return /[ሀ-᎟]/.test(s || ""); }

  function markLoaded(tile) { tile.classList.add("is-loaded"); }
  function markFailed(tile, el) {
    tile.classList.remove("is-loaded");
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function buildMedia(tile, item) {
    var media = document.createElement("div");
    media.className = "tile__media";
    var el;

    if (item.type === "video" && !item.poster) {
      // No cover picture: show the first frame of the video.
      el = document.createElement("video");
      el.muted = true;
      el.playsInline = true;
      el.preload = "metadata";
      el.setAttribute("aria-hidden", "true");
      el.addEventListener("loadeddata", function () { markLoaded(tile); });
      el.addEventListener("error", function () { markFailed(tile, el); });
      el.src = item.src + (item.src.indexOf("#") === -1 ? "#t=0.1" : "");
    } else {
      el = document.createElement("img");
      el.alt = "";
      el.loading = "lazy";
      el.decoding = "async";
      el.addEventListener("load", function () { markLoaded(tile); });
      el.addEventListener("error", function () { markFailed(tile, el); });
      el.src = item.type === "video" ? item.poster : item.src;
      if (el.complete && el.naturalWidth) markLoaded(tile);
    }

    media.appendChild(el);
    return media;
  }

  function buildTile(item, index, size, tone, position) {
    var isVideo = item.type === "video";
    var number = pad(items.indexOf(item) + 1);
    var tile = document.createElement("button");
    tile.type = "button";
    tile.className = "tile tile--" + tone + (size[0] >= 3 && size[1] >= 3 ? " tile--lg" : "");
    tile.style.gridColumn = "span " + size[0];
    tile.style.gridRow = "span " + size[1];
    tile.style.setProperty("--i", position);
    tile.setAttribute("aria-label", (isVideo ? "Play video " : "Open photo ") + number + " · " + (item.category || ""));

    tile.appendChild(buildMedia(tile, item));

    var num = document.createElement("span");
    num.className = "tile__num";
    num.textContent = number;
    tile.appendChild(num);

    if (isVideo) {
      var badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = "VIDEO";
      tile.appendChild(badge);
    }

    var center = document.createElement("span");
    center.className = "tile__center";
    var large = size[0] >= 3 && size[1] >= 3;
    center.innerHTML = isVideo
      ? '<span class="play' + (large ? " play--lg" : "") + '">' + ICON_PLAY + '</span><span class="placeholder-label">[Video]</span>'
      : '<span class="tile__icon">' + ICON_IMAGE + '</span><span class="placeholder-label">[Photo]</span>';
    tile.appendChild(center);

    if (item.category) {
      var tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = item.category;
      if (isAmharic(item.category)) tag.lang = "am";
      tile.appendChild(tag);
    }

    tile.addEventListener("click", function () { openLightbox(index); });
    return tile;
  }

  function renderGallery() {
    visible = current === "All"
      ? items.slice()
      : items.filter(function (it) { return it.category === current; });

    var sizes = layout(visible.length);
    var frag = document.createDocumentFragment();

    visible.forEach(function (item, i) {
      frag.appendChild(buildTile(item, i, sizes[i], TONES[i % TONES.length], i));
    });

    galleryEl.innerHTML = "";
    if (!visible.length) {
      var empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "More coming soon.";
      galleryEl.appendChild(empty);
      return;
    }
    galleryEl.appendChild(frag);
  }

  renderGallery();

  /* ---------------- Lightbox ---------------- */

  var lb = $("#lightbox");
  var lbStage = $("#lbStage");
  var lbCount = $("#lbCount");
  var lbTag = $("#lbTag");
  var lbIndex = 0;
  var lastFocus = null;
  var canDialog = typeof lb.showModal === "function";

  function showItem(i) {
    if (!visible.length) return;
    lbIndex = (i + visible.length) % visible.length;
    var item = visible[lbIndex];

    stopMedia();
    lbStage.innerHTML = "";

    var el;
    if (item.type === "video") {
      el = document.createElement("video");
      el.controls = true;
      el.autoplay = true;
      el.playsInline = true;
      if (item.poster) el.poster = item.poster;
      el.src = item.src;
    } else {
      el = document.createElement("img");
      el.alt = item.alt || ((item.category || "Photo") + " · Kidus Krative");
      el.src = item.src;
    }
    el.addEventListener("error", function () {
      lbStage.innerHTML = '<p class="lightbox__error">' + (item.type === "video" ? "[Video]" : "[Photo]") + "</p>";
    });
    lbStage.appendChild(el);

    lbCount.textContent = pad(lbIndex + 1) + " / " + pad(visible.length);
    lbTag.textContent = item.category || "";
    lbTag.hidden = !item.category;
    lbTag.lang = isAmharic(item.category) ? "am" : "";

    var many = visible.length > 1;
    $("#lbPrev").hidden = !many;
    $("#lbNext").hidden = !many;
  }

  function stopMedia() {
    var v = lbStage.querySelector("video");
    if (v) {
      v.pause();
      v.removeAttribute("src");
      v.load();
    }
  }

  function openLightbox(i) {
    lastFocus = document.activeElement;
    showItem(i);
    document.documentElement.classList.add("is-locked");
    if (canDialog) lb.showModal();
    else lb.setAttribute("open", "");
    $("#lbClose").focus();
  }

  function closeLightbox() {
    if (canDialog && lb.open) lb.close();
    else lb.removeAttribute("open");
  }

  lb.addEventListener("close", function () {
    stopMedia();
    lbStage.innerHTML = "";
    document.documentElement.classList.remove("is-locked");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  });

  $("#lbClose").addEventListener("click", closeLightbox);
  $("#lbPrev").addEventListener("click", function () { showItem(lbIndex - 1); });
  $("#lbNext").addEventListener("click", function () { showItem(lbIndex + 1); });

  // Click on the dark empty area closes the viewer
  lbStage.addEventListener("click", function (e) {
    if (e.target === lbStage) closeLightbox();
  });

  document.addEventListener("keydown", function (e) {
    if (!lb.open && !lb.hasAttribute("open")) return;
    if (e.key === "ArrowLeft") showItem(lbIndex - 1);
    else if (e.key === "ArrowRight") showItem(lbIndex + 1);
    else if (e.key === "Escape" && !canDialog) closeLightbox();
  });

  // Swipe left / right on phones
  var touchX = null;
  var touchY = null;
  lbStage.addEventListener("touchstart", function (e) {
    touchX = e.touches[0].clientX;
    touchY = e.touches[0].clientY;
  }, { passive: true });
  lbStage.addEventListener("touchend", function (e) {
    if (touchX === null) return;
    var dx = e.changedTouches[0].clientX - touchX;
    var dy = e.changedTouches[0].clientY - touchY;
    touchX = touchY = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      showItem(lbIndex + (dx < 0 ? 1 : -1));
    } else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) {
      closeLightbox(); // swipe down to close
    }
  }, { passive: true });
})();
