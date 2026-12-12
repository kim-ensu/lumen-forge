document.documentElement.classList.remove("no-js");

const canvas = document.querySelector(".viewport");
const chapters = Array.from(document.querySelectorAll(".chapter"));
const scenes = Array.from(document.querySelectorAll(".backdrop .scene img"));
const foreground = chapters.map(chapter => chapter.querySelector(".study, .gallery-art"));
const timeline = document.querySelector(".timeline");
const headerLinks = Array.from(document.querySelectorAll(".chapter-nav a, .header-cta"));
const timelineLinks = Array.from(timeline.querySelectorAll("a"));
const chapterNumber = document.querySelector("#current-chapter");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Each group spans one chapter. x/y are percentages of the artwork area,
// followed by width in vw, rotation in degrees and the parallax multiplier.
const motifs = [
  [
    ["petal", 39, 8, 2.4, 86, .8], ["bud", 35, 13, 1.2, 35, .6],
    ["petal", 85, 23, 3.9, 62, 1.5], ["bud", 90, 16, 1.6, 125, .7],
    ["petal", 45, 80, 2.5, 135, 1], ["bud", 39, 88, 1.4, 30, .65],
    ["silk", 89, 77, 34, -9, 1.25]
  ],
  [
    ["petal", 27, 8, 2.2, 102, .85], ["bud", 34, 12, 1, 155, .6],
    ["petal", 46, 74, 3.4, 48, 1.3], ["bud", 41, 81, 1.7, -22, .9],
    ["petal", 96, 27, 3.1, 110, 1.2]
  ],
  [
    ["cord", 38, 89, 20, -6, 1.3], ["petal", 26, 79, 2.2, 18, .8],
    ["petal", 46, 20, 2.8, 111, 1.25], ["bud", 41, 14, 1.4, 3, .7],
    ["petal", 96, 93, 2.8, 75, 1.45]
  ],
  [
    ["petal", 10, 9, 2.1, 34, .8], ["petal", 34, 21, 3.6, 106, 1.35],
    ["bud", 39, 13, 1.6, 124, .65], ["bud", 27, 79, 2, -13, .8],
    ["petal", 34, 86, 4.3, 35, 1.6], ["petal", 95, 29, 2.6, 130, 1.1],
    ["bud", 98, 21, 1.3, 65, .6]
  ],
  [
    ["petal", 6, 15, 2.3, 55, .8], ["bud", 12, 9, 1.4, 18, .7],
    ["sash", 48, 79, 14, -24, 1.3], ["petal", 36, 87, 2.8, 69, 1.1],
    ["petal", 89, 25, 2.6, 112, 1]
  ]
];

const fragmentLayer = document.querySelector(".fragments");
const pencilLine = document.querySelector(".paper-edge use");
const fragmentGroups = motifs.map((items, chapter) => {
  const group = document.createElement("div");
  group.className = "fragment-group";
  group.dataset.scene = chapters[chapter].id;
  group.style.left = `${chapter * 100}vw`;
  items.forEach(([shape, x, y, size, angle, speed], i) => {
    const piece = document.createElement("div");
    piece.className = `fragment fragment--${shape}`;
    piece.style.setProperty("--x", x + "%");
    piece.style.setProperty("--y", y + "%");
    piece.style.setProperty("--size", size);
    piece.style.setProperty("--angle", angle + "deg");
    piece.style.setProperty("--speed", speed);
    piece.style.setProperty("--period", (7 + (chapter + i * 3) % 5) + "s");
    piece.style.setProperty("--phase", (-i * 2.3 - chapter) + "s");
    const sprite = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const use = document.createElementNS(sprite.namespaceURI, "use");
    use.setAttribute("href", "#" + shape);
    sprite.append(use);
    piece.append(sprite);
    group.append(piece);
  });
  fragmentLayer.append(group);
  return group;
});

let target = canvas.scrollLeft;
let position = target;
let animationFrame = 0;
let lastFrame = 0;
let activeChapter = -1;

function maxScroll() {
  return canvas.scrollWidth - canvas.clientWidth;
}

function updateProgress() {
  const progress = maxScroll() ? canvas.scrollLeft / maxScroll() : 0;
  const chapterPosition = progress * (chapters.length - 1);
  const nextChapter = Math.round(chapterPosition);
  pencilLine.style.strokeDashoffset = 80 * (1 - progress);
  if (!reducedMotion.matches) {
    // Keep every composition at its original position when its chapter is centred.
    const depth = Math.min(canvas.clientWidth * .075, 115);
    scenes.forEach((image, index) => {
      const offset = Math.max(-1, Math.min(1, chapterPosition - index)) * depth;
      image.style.setProperty("--depth", `${offset.toFixed(2)}px`);
      foreground[index]?.style.setProperty("--foreground", `${(-offset * .28).toFixed(2)}px`);
      const group = fragmentGroups[index];
      const distance = chapterPosition - index;
      group.hidden = Math.abs(distance) > 1.4;
      if (!group.hidden) {
        group.style.setProperty("--travel", `${(-distance * canvas.clientWidth * .19).toFixed(2)}px`);
        group.style.setProperty("--turn", `${(distance * 43).toFixed(2)}deg`);
      }
    });
  }
  timeline.style.setProperty("--journey", `${progress * 80}%`);

  if (nextChapter === activeChapter) return;
  activeChapter = nextChapter;
  const hash = `#${chapters[activeChapter].id}`;
  chapterNumber.textContent = String(activeChapter + 1).padStart(2, "0");

  for (const link of [...headerLinks, ...timelineLinks]) {
    if (link.hash === hash) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

function animateFrame(time) {
  const elapsed = lastFrame ? Math.min(time - lastFrame, 50) : 16;
  const diff = target - position;
  lastFrame = time;

  if (Math.abs(diff) <= .65) {
    canvas.scrollLeft = target;
    animationFrame = 0;
    lastFrame = 0;
    return;
  }

  position += diff * (1 - Math.exp(-elapsed / 116));
  canvas.scrollLeft = position;
  animationFrame = requestAnimationFrame(animateFrame);
}

function stopAnimation() {
  cancelAnimationFrame(animationFrame);
  lastFrame = 0;
  animationFrame = 0;
  position = canvas.scrollLeft;
  target = position;
}

function moveTo(left, instantly = false) {
  target = Math.max(0, Math.min(left, maxScroll()));

  if (instantly || reducedMotion.matches) {
    canvas.scrollLeft = target;
    stopAnimation();
    updateProgress();
    return;
  }

  if (!animationFrame) {
    position = canvas.scrollLeft;
    animationFrame = requestAnimationFrame(animateFrame);
  }
}

function visibleDialog() {
  return document.querySelector("dialog[open]");
}

window.addEventListener("wheel", event => {
  if (event.ctrlKey || event.metaKey || visibleDialog() || !maxScroll()) return;

  const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
  const delta = horizontal ? event.deltaX : event.deltaY;
  if (!delta) return;

  event.preventDefault();
  let distance = delta;
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) distance *= 18;
  if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) distance *= canvas.clientWidth;
  else if (!horizontal) distance *= Math.min(1.55, Math.max(1, canvas.clientWidth / 1440));
  moveTo((animationFrame ? target : canvas.scrollLeft) + distance);
}, { passive: false });

canvas.addEventListener("scroll", updateProgress, { passive: true });
let drag = null;
canvas.addEventListener("pointerdown", event => {
  stopAnimation();
  if (event.pointerType !== "mouse" || event.button !== 0 ||
      event.target.closest("a, button, input, label") || event.shiftKey) return;
  drag = { id: event.pointerId, startX: event.clientX, left: canvas.scrollLeft };
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add("is-dragging");
});
canvas.addEventListener("pointermove", event => {
  if (drag?.id !== event.pointerId) return;
  canvas.scrollLeft = drag.left + drag.startX - event.clientX;
});
canvas.addEventListener("lostpointercapture", event => {
  if (drag?.id !== event.pointerId) return;
  drag = null;
  canvas.classList.remove("is-dragging");
});
canvas.addEventListener("dragstart", event => {
  if (event.target instanceof HTMLImageElement) event.preventDefault();
});

function chapterFor(hash) {
  return chapters.find(chapter => `#${chapter.id}` === hash);
}

function openChapter(chapter, instantly = false) {
  moveTo(chapter.offsetLeft, instantly);
}

document.addEventListener("click", event => {
  const link = event.target.closest("a[href^='#']");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
  const chapter = chapterFor(link.hash);
  if (!chapter) return;

  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, "", link.hash);
  openChapter(chapter);
});

canvas.addEventListener("keydown", event => {
  if (event.target !== canvas || event.altKey || event.ctrlKey || event.metaKey) return;
  const ahead = { ArrowRight: 96, ArrowDown: 96, PageDown: canvas.clientWidth };
  const behind = { ArrowLeft: -96, ArrowUp: -96, PageUp: -canvas.clientWidth };
  const distances = { ...ahead, ...behind, " ": (event.shiftKey ? -1 : 1) * canvas.clientWidth };
  const distance = distances[event.key];

  if (event.key === "Home") moveTo(0);
  else if (event.key === "End") moveTo(maxScroll());
  else if (distance) moveTo((animationFrame ? target : canvas.scrollLeft) + distance);
  else return;

  event.preventDefault();
});

window.addEventListener("hashchange", () => openChapter(chapterFor(location.hash) ?? chapters[0]));
window.addEventListener("resize", () => openChapter(chapters[Math.max(0, activeChapter)], true));
reducedMotion.addEventListener("change", () => {
  stopAnimation();
  fragmentGroups.forEach(group => { group.hidden = false; });
  updateProgress();
});
openChapter(chapterFor(location.hash) ?? chapters[0], true);

const modules = {
  foundation: {
    image: "foundation-sketch.jpg",
    alt: "Линейный эскиз персонажа в профиль",
    author: "Kan Liu",
    description: "Собираем сложный объект из простых форм. Рисуем с натуры и проверяем, читается ли силуэт с первого взгляда."
  },
  light: {
    image: "dawnbringer-1120.jpg",
    alt: "Контрастный свет на доспехах героини",
    author: "Bo Chen",
    description: "Строим объём светом и тенью. Подбираем палитру и направляем взгляд яркостью и температурой цвета."
  },
  character: {
    image: "tying-hair-960.jpg",
    alt: "Девушка завязывает волосы, сидя на летательной машине",
    author: "Kan Liu",
    description: "Ищем позу, костюм и детали, которые рассказывают о герое. Доводим один эскиз до цветной иллюстрации."
  },
  world: {
    image: "skylines-1920.jpg",
    alt: "Панорама города с кораблём над крышами",
    author: "Kan Liu",
    description: "Задаём перспективу, распределяем планы и выбираем главный акцент. Собираем законченную сцену."
  }
};

const moduleList = document.querySelector(".module-list");
const moduleButtons = [...moduleList.querySelectorAll(".module")];
const moduleFrame = document.querySelector(".module-image");
const moduleCredit = document.querySelector(".module-credit");
const moduleDescription = document.querySelector(".module-description");
const moduleAutoplay = document.querySelector("#module-autoplay");
const moduleLayers = moduleButtons.map((button, index) => {
  if (!index) return moduleFrame.querySelector(".module-layer");

  const key = button.dataset.module;
  const item = modules[key];
  const layer = document.createElement("div");
  layer.className = "module-layer";
  layer.dataset.moduleImage = key;
  layer.setAttribute("aria-hidden", "true");

  const image = new Image();
  image.decoding = "async";
  image.loading = "lazy";
  image.src = `assets/${item.image}`;
  image.alt = item.alt;
  layer.append(image);
  moduleFrame.append(layer);
  return layer;
});

let currentModule = 0;
let moduleTimer;
let moduleRequest = 0;
let programVisible = false;
let moduleHover = false;
let autoModules = !reducedMotion.matches;

function canRotateModules() {
  return autoModules && programVisible && !document.hidden && !visibleDialog() &&
    !moduleHover && !moduleList.matches(":has(:focus-visible)");
}

function scheduleModule(next = (currentModule + 1) % moduleButtons.length) {
  clearTimeout(moduleTimer);
  if (canRotateModules()) moduleTimer = setTimeout(() => showModule(next, true), 5200);
}

async function showModule(index, automatic = false) {
  const request = ++moduleRequest;
  clearTimeout(moduleTimer);
  if (index === currentModule) {
    scheduleModule();
    return;
  }

  const layer = moduleLayers[index];
  try {
    await layer.querySelector("img").decode();
  } catch {
    if (request === moduleRequest) scheduleModule((index + 1) % moduleButtons.length);
    return;
  }
  if (request !== moduleRequest) return;
  if (automatic && !canRotateModules()) return;

  const outgoing = moduleLayers[currentModule];
  outgoing.classList.remove("is-current");
  outgoing.setAttribute("aria-hidden", "true");
  moduleButtons[currentModule].setAttribute("aria-pressed", "false");

  currentModule = index;
  layer.classList.add("is-current");
  layer.removeAttribute("aria-hidden");
  const button = moduleButtons[index];
  const item = modules[button.dataset.module];
  button.setAttribute("aria-pressed", "true");
  moduleCredit.textContent = item.author;
  moduleDescription.textContent = item.description;

  if (!reducedMotion.matches) {
    for (const animation of moduleDescription.getAnimations()) animation.cancel();
    moduleDescription.animate([{ opacity: .45, translate: "0 3px" }, { opacity: 1, translate: "0 0" }], {
      duration: 480,
      easing: "ease-out"
    });
  }

  scheduleModule();
}

function setModuleAutoplay(enabled) {
  autoModules = enabled;
  moduleAutoplay.setAttribute("aria-pressed", String(enabled));
  scheduleModule();
}

moduleButtons.forEach((button, index) => button.addEventListener("click", () => showModule(index)));
moduleAutoplay.hidden = false;
setModuleAutoplay(autoModules);
moduleAutoplay.addEventListener("click", () => setModuleAutoplay(!autoModules));
reducedMotion.addEventListener("change", event => setModuleAutoplay(!event.matches));

moduleList.addEventListener("pointerenter", event => {
  if (event.pointerType !== "mouse") return;
  moduleHover = true;
  scheduleModule();
});
moduleList.addEventListener("pointerleave", () => {
  moduleHover = false;
  scheduleModule();
});
moduleList.addEventListener("focusin", () => scheduleModule());
moduleList.addEventListener("focusout", () => queueMicrotask(() => scheduleModule()));
document.addEventListener("visibilitychange", () => scheduleModule());

const programObserver = new IntersectionObserver(([entry]) => {
  programVisible = entry.intersectionRatio >= .6;
  scheduleModule();
}, { root: canvas, threshold: .6 });
programObserver.observe(document.querySelector(".program"));

const artworks = [
  { file: "batibat.jpg", title: "Batibat", author: "John Patrick Ganas", alt: "Фигура с ветвями, напоминающими руки, на фиолетовом фоне" },
  { file: "woodland-knight.jpg", title: "Рыцарь в лесу", author: "Haiyang", alt: "Закованный в доспехи рыцарь в тёмной лесной чаще" },
  { file: "tying-hair.jpg", title: "Tying Hair", author: "Kan Liu", alt: "Девушка завязывает волосы, сидя на летательной машине" },
  { file: "mythmaker.jpg", title: "Mythmaker Irelia", author: "Bo Chen", alt: "Героиня в окружении красных лент на светлом фоне" },
  { file: "irelia-clouds.jpg", title: "Irelia · Облака", author: "Bo Chen", alt: "Девушка с развевающимися волосами среди облаков и лепестков" },
  { file: "irelia-night.jpg", title: "Irelia · Ночной город", author: "Bo Chen", alt: "Героиня с голубым источником света на фоне ночного города" },
  { file: "ashiya.webp", title: "Ashiya", author: "Shy", alt: "Цифровая иллюстрация Ashiya" },
  { file: "spear.jpg", title: "Воин с копьём", author: "Z.W. Gu", alt: "Воин с длинным копьём на ветру" },
  { file: "skylines.jpg", title: "Воздушный город", author: "Kan Liu", alt: "Широкая сцена с кораблём, парящим среди крыш" },
  { file: "skylines-detail-east.jpg", title: "Воздушный город · корабль", author: "Kan Liu", alt: "Фрагмент панорамы с корпусом парящего корабля" },
  { file: "skylines-detail-west.jpg", title: "Воздушный город · небо", author: "Kan Liu", alt: "Фрагмент панорамы с небом, облаками и красными лентами" },
  { file: "dawnbringer.jpg", title: "Dawnbringer Irelia", author: "Bo Chen", alt: "Героиня в тёмных доспехах в окружении сияющих клинков" }
];

const lightbox = document.querySelector("#lightbox");
const lightboxImage = document.querySelector("#lightbox-image");
const lightboxName = document.querySelector("#lightbox-name");
const lightboxAuthor = document.querySelector("#lightbox-author");
const artPosition = document.querySelector("#art-position");
let artworkIndex = 0;
const zoomButton = document.querySelector("#art-zoom");
const artWindow = document.querySelector(".art-window");
const preview = document.querySelector("#gallery-art");
const tiles = Array.from(preview.querySelectorAll(".artwork"));
const range = document.querySelector("#preview-range");
const galleryOpen = document.querySelector(".gallery-open");
const pageCount = Math.ceil(artworks.length / tiles.length);
let previewPage = 0;
let previewRequest = 0;

function thumbnail(art) {
  return "assets/" + art.file.replace(/\.jpg$/, "-560.jpg");
}

galleryOpen.querySelector("span").textContent = `Открыть все ${artworks.length} работ`;

function showPreview(page) {
  previewPage = (page + pageCount) % pageCount;
  const first = previewPage * tiles.length;
  const group = artworks.slice(first, first + tiles.length);
  const request = ++previewRequest;
  preview.dataset.page = previewPage;
  galleryOpen.dataset.zoom = first;
  range.textContent = `${first + 1}–${first + group.length} из ${artworks.length}`;
  tiles.forEach((tile, i) => {
    const art = group[i];
    tile.hidden = !art;
    if (!art) return;
    tile.dataset.zoom = first + i;
    tile.setAttribute("aria-label", `Открыть «${art.title}», ${art.author}`);
    tile.querySelector("span").textContent = art.author;
    const image = tile.querySelector("img");
    const file = thumbnail(art);
    if (image.getAttribute("src") === file) return;
    image.classList.add("pending");
    image.src = file;
    image.decode().catch(() => {
      if (request === previewRequest) image.src = `assets/${art.file}`;
    }).finally(() => {
      if (request === previewRequest) image.classList.remove("pending");
    });
  });
}

showPreview(0);
document.querySelector("#preview-prev").addEventListener("click", () => showPreview(previewPage - 1));
document.querySelector("#preview-next").addEventListener("click", () => showPreview(previewPage + 1));

function setZoom(zoomed) {
  zoomButton.classList.toggle("zoomed", zoomed);
  zoomButton.setAttribute("aria-label", zoomed ? "Показать целиком" : "Увеличить изображение");
}

zoomButton.addEventListener("click", event => {
  const box = zoomButton.getBoundingClientRect();
  const x = event.detail ? (event.clientX - box.left) / box.width : .5;
  const y = event.detail ? (event.clientY - box.top) / box.height : .5;
  const zoomed = !zoomButton.classList.contains("zoomed");
  setZoom(zoomed);
  if (zoomed) {
    artWindow.scrollLeft = zoomButton.offsetWidth * x - artWindow.clientWidth / 2;
    artWindow.scrollTop = zoomButton.offsetHeight * y - artWindow.clientHeight / 2;
  }
});

function showArtwork(index) {
  setZoom(false);
  artworkIndex = (index + artworks.length) % artworks.length;
  const artwork = artworks[artworkIndex];
  // Keep the small version visible while the full-size file loads.
  const source = `assets/${artwork.file}`;
  lightboxImage.src = thumbnail(artwork);
  const full = new Image();
  full.src = source;
  full.decode().then(() => {
    if (artworks[artworkIndex] === artwork && lightbox.open) lightboxImage.src = source;
  }).catch(() => { /* Keep the preview if the original is unavailable. */ });
  lightboxImage.alt = artwork.alt;
  lightboxName.textContent = artwork.title;
  lightboxAuthor.textContent = artwork.author;
  artPosition.textContent = `${artworkIndex + 1} / ${artworks.length}`;
}

for (const button of document.querySelectorAll("[data-zoom]")) {
  button.addEventListener("click", () => {
    stopAnimation();
    showArtwork(Number(button.dataset.zoom));
    lightbox.showModal();
  });
}

document.querySelector("#art-back").addEventListener("click", () => showArtwork(artworkIndex - 1));
document.querySelector("#art-next").addEventListener("click", () => showArtwork(artworkIndex + 1));
lightbox.addEventListener("close", () => {
  const page = Math.floor(artworkIndex / tiles.length);
  if (page !== previewPage) showPreview(page);
});
lightbox.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") showArtwork(artworkIndex - 1);
  else if (event.key === "ArrowRight") showArtwork(artworkIndex + 1);
  else return;
  event.preventDefault();
});

const exercise = document.querySelector("#exercise");
const course = document.querySelector("#course");
document.querySelector(".course-open").addEventListener("click", () => {
  stopAnimation();
  course.showModal();
  scheduleModule();
});
document.querySelector("#course-practice").addEventListener("click", () => {
  course.close();
  exercise.showModal();
});
document.querySelector("#exercise-open").addEventListener("click", () => {
  stopAnimation();
  exercise.showModal();
});

for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("close", () => scheduleModule());
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
}
