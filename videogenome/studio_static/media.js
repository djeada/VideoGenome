"use strict";
// Moving previews: loaded lazily, played only while on screen, and stoppable.
// Loaded before app.js; its functions use app.js helpers only when called.

const motion = {
  on: true,
  visible: new Set(),
  observer: null,
};

function motionPreference() {
  try {
    const stored = localStorage.getItem("vg-studio-motion");
    if (stored === "on" || stored === "off") return stored === "on";
  } catch {}
  return !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function playClip(video) {
  if (!video.getAttribute("src") && video.dataset.src)
    video.setAttribute("src", video.dataset.src);
  video.muted = true;
  video.play().then(
    () => video.closest(".clip")?.classList.add("playing"),
    () => {}, // Autoplay refused or the element left the page.
  );
}
function stopClip(video) {
  video.pause();
  video.closest(".clip")?.classList.remove("playing");
}

function watchClip(video) {
  motion.observer ||= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target;
        if (entry.isIntersecting) {
          motion.visible.add(el);
          if (motion.on) playClip(el);
        } else {
          motion.visible.delete(el);
          stopClip(el);
        }
      }
      // Forget clips that a re-render removed from the page.
      for (const el of motion.visible)
        if (!el.isConnected) motion.visible.delete(el);
    },
    { threshold: 0.35 },
  );
  motion.observer.observe(video);
}

function setMotion(on, remember = true) {
  motion.on = on;
  if (remember)
    try {
      localStorage.setItem("vg-studio-motion", on ? "on" : "off");
    } catch {}
  const button = $("#motion-toggle");
  button.setAttribute("aria-pressed", String(on));
  button.querySelector("span").textContent = on ? "Motion on" : "Motion off";
  document.body.classList.toggle("motion-off", !on);
  for (const video of motion.visible) on ? playClip(video) : stopClip(video);
}

// A muted looping clip in a fixed box. Portrait and square clips keep their
// shape over a blurred copy of their own poster. With motion off, pointing at or
// focusing the card plays it.
function clipView(media, { label, badge, fit = "contain" } = {}) {
  const box = h("div", { class: `clip fit-${fit}` });
  if (media.poster) {
    const backdrop = h("span", { class: "clip-backdrop", "aria-hidden": "true" });
    backdrop.style.backgroundImage = `url("${media.poster}")`;
    box.append(backdrop);
  }
  if (media.video) {
    const video = h("video", {
      "data-src": media.video,
      poster: media.poster || null,
      muted: true,
      loop: true,
      playsinline: true,
      preload: "none",
      "aria-label": label || "Rendered sample",
    });
    video.muted = true;
    box.append(video);
    watchClip(video);
    box.addEventListener("pointerenter", () => playClip(video));
    box.addEventListener("pointerleave", () => {
      if (!motion.on) stopClip(video);
    });
  } else if (media.poster) {
    box.append(h("img", { src: media.poster, alt: label || "", loading: "lazy" }));
  }
  if (badge) box.append(h("span", { class: "clip-badge" }, badge));
  return box;
}

const shapeName = (media) =>
  !media?.width
    ? ""
    : media.width > media.height
      ? "16:9"
      : media.width < media.height
        ? "9:16"
        : "1:1";

// ---- Showcase -------------------------------------------------------------
const FEATURED = [
  "commercial.product-hero-3d",
  "social.painted-story",
  "social.collage-story",
  "social.kinetic-promo",
  "social.cinematic-title",
  "educational.cutaway-explainer",
  "social.route-story",
  "commercial.feature-launch",
  "educational.woodcut-history",
  "social.character-story",
  "educational.lowpoly-world",
];
const WALL = [
  "educational.chart-story",
  "social.quiz-challenge",
  "educational.sketch-explainer",
  "social.puppet-story",
  "commercial.stat-highlights",
  "social.motion-showreel",
  "educational.how-it-works",
  "social.diorama-story",
  "educational.history-timeline",
  "commercial.title-sting",
  "educational.paper-popup",
  "social.event-teaser",
];
const LOOK_STRIP = [
  "pixel-art",
  "comic-panels",
  "rubber-hose",
  "stop-motion-clay",
  "colored-shadow-puppetry",
  "stick-figure-story",
  "paper-collage",
  "sand-animation",
  "anime-cel",
  "silent-film",
  "manga-screentone",
  "embroidery",
];

const stage = { list: [], index: 0, timer: null };

function templateTitle(id) {
  return state.templates.find((t) => t.id === id)?.title || pretty(id);
}

function showStage(index, byPerson = false) {
  clearTimeout(stage.timer);
  if (!stage.list.length) return;
  stage.index = (index + stage.list.length) % stage.list.length;
  const [id, media] = stage.list[stage.index];
  const screen = clear($("#stage-screen"));
  const view = clipView(media, { label: `${templateTitle(id)}: rendered sample` });
  const video = view.querySelector("video");
  video.loop = false;
  video.addEventListener("ended", () => showStage(stage.index + 1));
  screen.append(view);
  $("#stage-title").textContent = templateTitle(id);
  $("#stage-meta").textContent =
    `${shapeName(media)} · ${Math.round(media.seconds)}s · rendered from code with sample copy`;
  $("#stage-use").onclick = () => openTemplate(id);
  $("#stage-sound").onclick = () => openWatch(templateTitle(id), media, id);
  document.querySelectorAll("#stage-strip button").forEach((button, i) => {
    button.setAttribute("aria-current", String(i === stage.index));
  });
  const current = $(`#stage-strip button:nth-child(${stage.index + 1})`);
  if (byPerson)
    current?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

// A full player with sound, opened on request (browsers block unasked audio).
function openWatch(title, media, templateId) {
  const dialog = $("#watch-dialog");
  $("#watch-title").textContent = title;
  const video = h("video", {
    src: media.video,
    poster: media.poster || null,
    controls: true,
    autoplay: true,
    playsinline: true,
    loop: true,
  });
  clear($("#watch-body")).append(
    video,
    templateId
      ? h(
          "div",
          { class: "dialog-actions" },
          h(
            "button",
            {
              class: "btn primary",
              onclick: () => {
                dialog.close();
                openTemplate(templateId);
              },
            },
            "Make this with your words",
            icon("arrow"),
          ),
        )
      : null,
  );
  dialog.showModal();
}

function renderShowcase() {
  const media = state.showcase;
  const templates = media.templates || {};
  const have = (ids) =>
    ids.filter((id) => templates[id]?.video).map((id) => [id, templates[id]]);

  const ready = state.library.filter((r) => r.level === "template").length;
  const looks = state.styles.filter((s) => s.level === "template").length;
  clear($("#home-stats")).append(
    ...[
      [ready, "video classes ready to fill"],
      [looks, "renderable looks"],
      [state.recipes.length, "code recipes to tune"],
      ["0", "API keys needed for text-driven videos"],
    ].map(([n, text]) => h("div", {}, h("b", {}, String(n)), h("span", {}, text))),
  );

  stage.list = have(FEATURED);
  $("#stage").classList.toggle("hidden", !stage.list.length);
  $("#home-no-media").classList.toggle("hidden", Boolean(stage.list.length));
  clear($("#stage-strip")).append(
    ...stage.list.map(([id, item], i) => {
      const button = h(
        "button",
        {
          type: "button",
          "aria-label": `Show ${templateTitle(id)}`,
          title: templateTitle(id),
          onclick: () => showStage(i, true),
        },
        h("img", { src: item.poster, alt: "" }),
      );
      return button;
    }),
  );
  showStage(0);

  clear($("#wall")).append(
    ...have(WALL).map(([id, item]) =>
      h(
        "button",
        {
          type: "button",
          class: "wall-tile",
          onclick: () => openWatch(templateTitle(id), item, id),
        },
        clipView(item, { label: templateTitle(id) }),
        h("b", {}, templateTitle(id)),
      ),
    ),
  );
  $("#home-wall").classList.toggle("hidden", !have(WALL).length);

  renderLookSwitcher();

  const formats = media.formats || {};
  const shapes = ["16x9", "9x16", "1x1"].filter((f) => formats[f]?.video);
  $("#home-shapes").classList.toggle("hidden", shapes.length < 2);
  clear($("#shapes")).append(
    ...shapes.map((f) =>
      h(
        "figure",
        { class: `shape shape-${f}` },
        clipView(formats[f], { label: `The same explainer in ${f.replace("x", ":")}` }),
        h("figcaption", {}, f.replace("x", ":")),
      ),
    ),
  );
  syncClips($("#shapes"));

  const sounds = Object.entries(media.recipes || {}).filter(([, m]) => m.audio);
  const moving = Object.entries(media.recipes || {}).filter(([, m]) => m.video);
  $("#home-raw").classList.toggle("hidden", !sounds.length && !moving.length);
  const recipeTitle = (id) =>
    state.recipes.find((r) => r.id === id)?.title || pretty(id);
  clear($("#backdrops")).append(
    ...moving.map(([id, item]) =>
      h(
        "button",
        { type: "button", class: "wall-tile", onclick: () => openRecipe(id) },
        clipView(item, { label: recipeTitle(id) }),
        h("b", {}, recipeTitle(id)),
      ),
    ),
  );
  clear($("#sounds")).append(
    ...sounds.map(([id, item]) =>
      h(
        "figure",
        { class: "sound" },
        h("img", { src: item.poster, alt: "", loading: "lazy" }),
        h("figcaption", {}, recipeTitle(id)),
        h("audio", { src: item.audio, controls: true, preload: "none" }),
      ),
    ),
  );
}

// Keep clips that show the same job on the same frame.
function syncClips(container) {
  const videos = [...container.querySelectorAll("video")];
  const [lead, ...rest] = videos;
  if (!lead) return;
  lead.addEventListener("timeupdate", () => {
    for (const video of rest)
      if (video.readyState > 1 && Math.abs(video.currentTime - lead.currentTime) > 0.25)
        video.currentTime = lead.currentTime;
  });
}

function renderLookSwitcher() {
  const rows = LOOK_STRIP.map((id) => state.styles.find((s) => s.id === id)).filter(
    (s) => s?.preview?.video,
  );
  $("#home-looks").classList.toggle("hidden", !rows.length);
  if (!rows.length) return;
  const select = (row) => {
    clear($("#look-screen")).append(
      clipView(row.preview, { label: `${row.title}: sample` }),
    );
    $("#look-title").textContent = row.title;
    $("#look-summary").textContent = row.summary;
    $("#look-truth").textContent = row.emulation;
    $("#look-use").onclick = () => applyStyle(row.templates[0]);
    document.querySelectorAll("#look-chips button").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.look === row.id));
    });
  };
  clear($("#look-chips")).append(
    ...rows.map((row) =>
      h(
        "button",
        { type: "button", dataset: { look: row.id }, onclick: () => select(row) },
        h("img", { src: row.preview.poster, alt: "", loading: "lazy" }),
        h("span", {}, row.title),
      ),
    ),
  );
  select(rows[0]);
}

// ---- Side-by-side comparison of looks ---------------------------------------
const compare = new Set();
const COMPARE_LIMIT = 4;

function toggleCompare(id) {
  if (compare.has(id)) compare.delete(id);
  else if (compare.size >= COMPARE_LIMIT) {
    toast(`Compare up to ${COMPARE_LIMIT} looks at once. Remove one first.`);
  } else compare.add(id);
  document.querySelectorAll("[data-compare]").forEach((b) => {
    b.setAttribute("aria-pressed", String(compare.has(b.dataset.compare)));
    b.textContent = compare.has(b.dataset.compare) ? "Comparing ✓" : "Compare";
  });
  renderCompare();
}

function renderCompare() {
  const tray = $("#compare-tray");
  const rows = [...compare].map((id) => state.styles.find((s) => s.id === id));
  tray.classList.toggle("hidden", !rows.length);
  clear($("#compare-grid")).append(
    ...rows.map((row) =>
      h(
        "figure",
        {},
        clipView(row.preview, { label: row.title }),
        h(
          "figcaption",
          {},
          h("b", {}, row.title),
          h(
            "span",
            {},
            row.templates[0]
              ? h(
                  "button",
                  { class: "text-button", onclick: () => applyStyle(row.templates[0]) },
                  "Use",
                )
              : null,
            h(
              "button",
              { class: "text-button", onclick: () => toggleCompare(row.id) },
              "Remove",
            ),
          ),
        ),
      ),
    ),
  );
  syncClips($("#compare-grid"));
}
