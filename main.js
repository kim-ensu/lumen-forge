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

function setupPalette() {
  const root = document.documentElement;
  const panel = document.querySelector(".palette");
  const swatches = panel.querySelectorAll(".swatches button");
  const custom = panel.querySelector("#custom-accent");
  const output = panel.querySelector("output");

  const colors = {
    canvas: [...swatches].map(b => [b.value, b.title]),
    book: [["#b52f25", "Киноварь"], ["#773485", "Сливовый"], ["#2548ae", "Кобальт"],
      ["#126384", "Лазурный"], ["#09634b", "Изумрудный"], ["#97441b", "Терракота"]]
  };
  const chosen = { canvas: colors.canvas[0][0], book: colors.book[0][0] };
  let edition;

  // Keep accents legible against both the dark canvas and light paper.
  function readable(hex) {
    const rgb = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16));
    const brightness = rgb[0] * .213 + rgb[1] * .715 + rgb[2] * .072;
    if (edition === "book") {
      const scale = 1 / Math.max(1, brightness / 88, rgb[1] / 112, rgb[0] / 196);
      return "#" + rgb.map(c => Math.round(c * scale).toString(16).padStart(2, "0")).join("");
    }
    if (brightness >= 158) return hex;
    const mix = (158 - brightness) / (255 - brightness);
    return "#" + rgb.map(c => Math.round(c + (255 - c) * mix).toString(16).padStart(2, "0")).join("");
  }

  function setAccent(hex) {
    const color = readable(hex);
    chosen[edition] = color;
    root.style.setProperty("--accent", color);
    output.value = color.toUpperCase();
    for (const button of swatches) {
      button.setAttribute("aria-pressed", String(button.value === color));
    }
  }

  function choose(hex) {
    custom.value = hex;
    setAccent(hex);
  }
  for (const button of swatches) {
    button.addEventListener("click", () => choose(button.value));
  }
  custom.addEventListener("input", () => setAccent(custom.value));
  custom.addEventListener("change", () => { custom.value = output.value.toLowerCase(); });
  panel.querySelector(".palette-reset").addEventListener("click", () => choose(colors[edition][0][0]));
  for (const event of ["pointerdown", "focusin"]) {
    document.addEventListener(event, e => {
      if (panel.open && !panel.contains(e.target)) panel.open = false;
    });
  }
  panel.addEventListener("keydown", e => {
    if (e.key !== "Escape" || !panel.open) return;
    panel.open = false;
    panel.querySelector("summary").focus();
  });
  return name => {
    edition = name;
    swatches.forEach((button, index) => {
      [button.value, button.title] = colors[name][index];
      button.setAttribute("aria-label", button.title);
      button.style.setProperty("--swatch", button.value);
    });
    choose(chosen[name]);
  };
}

function setupEditions() {
  const root = document.documentElement;
  const palette = setupPalette();
  const buttons = document.querySelectorAll(".editions button");
  const theme = document.querySelector('meta[name="theme-color"]');
  const fromURL = () => new URL(location.href).searchParams.get("view") === "book";
  let activeEdition;
  function apply(book) {
    const edition = book ? "book" : "canvas";
    if (edition === activeEdition) return;
    activeEdition = edition;
    root.dataset.edition = edition;
    document.dispatchEvent(new Event("editionchange"));
    // Select the opening plate before lazy images decode, even outside the viewport.
    moduleRequest++;
    selectModule(book ? 1 : 0, false);
    moduleAutoplay.setAttribute("aria-controls", book ? "program-plates" : "program-artwork");
    buttons.forEach((button, index) => button.setAttribute("aria-pressed", String(index === Number(book))));
    theme.content = book ? "#f6f2e9" : "#101116";
    palette(edition);
    const portrait = book ? bookPortrait : coverArtwork;
    const refresh = !preview.hasAttribute("data-page") || artworks[3] !== portrait;
    artworks[3] = portrait;
    if (refresh && previewPage === 0) showPreview(0);
  }
  apply(fromURL());
  window.addEventListener("popstate", () => apply(fromURL()));

  let transition;
  buttons.forEach((button, index) => button.addEventListener("click", () => {
    if (button.getAttribute("aria-pressed") === "true") return;
    const book = index === 1;
    const change = () => {
      const url = new URL(location.href);
      if (book) url.searchParams.set("view", "book");
      else url.searchParams.delete("view");
      history.replaceState(history.state, "", url);
      apply(book);
    };
    transition?.skipTransition();
    if (reducedMotion.matches) return change();
    if (!document.startViewTransition) {
      change();
      document.body.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 410 });
      return;
    }
    const rect = button.getBoundingClientRect();
    root.style.setProperty("--origin", (rect.left + rect.width / 2) + "px " + (rect.top + rect.height / 2) + "px");
    transition = document.startViewTransition(change);
  }));
}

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
  if (!reducedMotion.matches) {
    // Keep every composition at its original position when its chapter is centred.
    const depth = Math.min(canvas.clientWidth * .075, 115);
    scenes.forEach((image, index) => {
      const offset = Math.max(-1, Math.min(1, chapterPosition - index)) * depth;
      image.style.setProperty("--depth", `${offset.toFixed(2)}px`);
      foreground[index]?.style.setProperty("--foreground", `${(-offset * .28).toFixed(2)}px`);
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
    bookImage: "character-color.jpg",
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

// The book can use a separate plate where the gallery already shows the canvas artwork.
const plates = moduleLayers.map((layer, index) => {
  const { bookImage } = modules[moduleButtons[index].dataset.module];
  const plate = bookImage ? new Image() : layer.querySelector("img").cloneNode();
  if (bookImage) {
    plate.loading = "lazy";
    plate.src = `assets/${bookImage}`;
  }
  plate.className = "book-only";
  plate.alt = "";
  moduleButtons[index].append(plate);
  return plate;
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
    const book = document.documentElement.dataset.edition === "book";
    await (book ? plates[index] : layer.querySelector("img")).decode();
  } catch {
    if (request === moduleRequest) scheduleModule((index + 1) % moduleButtons.length);
    return;
  }
  if (request !== moduleRequest) return;
  if (automatic && !canRotateModules()) return;

  selectModule(index, true);
}

function selectModule(index, animate) {
  const layer = moduleLayers[index];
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

  if (animate && !reducedMotion.matches) {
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
  { file: "batibat.jpg", title: "Batibat", author: "John Patrick Ganas", style: "Тёмное фэнтези", note: "Руки и ветви сплетаются в крону вокруг героини.", tint: "#713276", alt: "Фигура с ветвями, напоминающими руки, на фиолетовом фоне" },
  { file: "woodland-knight.jpg", title: "Рыцарь в лесу", author: "Haiyang", style: "Фэнтези", note: "Рыцарь почти сливается с лесом. Его выдаёт блеск лат.", tint: "#256154", alt: "Закованный в доспехи рыцарь в тёмной лесной чаще" },
  { file: "tying-hair.jpg", title: "Tying Hair", author: "Kan Liu", style: "Научная фантастика", note: "Пауза перед полётом высоко над городом.", tint: "#22538c", alt: "Девушка завязывает волосы, сидя на летательной машине" },
  { file: "mythmaker.jpg", title: "Mythmaker Irelia", author: "Bo Chen", style: "Фэнтези", note: "Красные ленты закручивают композицию вокруг героини.", tint: "#a21d42", alt: "Героиня в окружении красных лент на светлом фоне" },
  { file: "irelia-clouds.jpg", title: "Irelia · Облака", author: "Bo Chen", style: "Фэнтези", note: "Лепестки повторяют изгибы прядей на ветру.", tint: "#734580", alt: "Девушка с развевающимися волосами среди облаков и лепестков" },
  { file: "irelia-night.jpg", title: "Irelia · Ночной город", author: "Bo Chen", style: "Игровая иллюстрация", note: "Холодный свет отделяет героиню от ночного города.", tint: "#224e84", alt: "Героиня с голубым источником света на фоне ночного города" },
  { file: "ashiya.webp", title: "Ashiya", author: "Shy", style: "Тёмное фэнтези", note: "Золотые змеи замыкают кольцо света вокруг героини.", tint: "#aa461b", alt: "Воительница в окружении огненных змей и демонов" },
  { file: "spear.jpg", title: "Воин с копьём", author: "Z.W. Gu", style: "Цифровая живопись", note: "Наклон копья повторяет направление дождя.", tint: "#8e4727", alt: "Воин с длинным копьём на ветру" },
  { file: "skylines.jpg", title: "Воздушный город", author: "Kan Liu", style: "Концепт-арт", note: "Крошечные крыши подчёркивают масштаб корабля.", tint: "#185471", alt: "Широкая сцена с кораблём, парящим среди крыш" },
  { file: "skylines-detail-east.jpg", title: "Воздушный город · корабль", author: "Kan Liu", style: "Дизайн окружения", note: "Крупный план открывает устройство корпуса.", tint: "#2b5b79", alt: "Фрагмент панорамы с корпусом парящего корабля" },
  { file: "skylines-detail-west.jpg", title: "Воздушный город · небо", author: "Kan Liu", style: "Пейзаж", note: "Красные ленты ведут взгляд через облака.", tint: "#366487", alt: "Фрагмент панорамы с небом, облаками и красными лентами" },
  { file: "dawnbringer.jpg", title: "Dawnbringer Irelia", author: "Bo Chen", style: "Игровая иллюстрация", note: "Сияние клинков очерчивает тёмную броню.", tint: "#43388b", alt: "Героиня в тёмных доспехах в окружении сияющих клинков" }
];

const coverArtwork = artworks[3];
const bookPortrait = {
  source: "spirit-blossom.jpg", title: "Spirit Blossom Irelia", author: "Bo Chen",
  style: "Фэнтези", note: "Вытянутая к зрителю рука усиливает глубину портрета.",
  tint: "#56328b", alt: "Героиня с синими рогами протягивает руку сквозь вихрь розовых лепестков"
};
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
  if (art.source) return art.source;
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
    tile.style.setProperty("--tint", art.tint);
    const caption = tile.querySelector("span");
    caption.className = "art-caption";
    caption.replaceChildren();
    for (const [tag, text] of [["small", art.style], ["strong", art.author], ["em", art.note]]) {
      const line = document.createElement(tag);
      line.textContent = text;
      caption.append(line);
    }
    caption.id = "art-note-" + i;
    tile.setAttribute("aria-describedby", caption.id);
    const image = tile.querySelector("img");
    const file = thumbnail(art);
    if (image.getAttribute("src") === file) return;
    image.classList.add("pending");
    image.src = file;
    image.decode().catch(() => {
      if (request === previewRequest && art.file) image.src = `assets/${art.file}`;
    }).finally(() => {
      if (request === previewRequest) image.classList.remove("pending");
    });
  });
}

setupEditions();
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
  artworkIndex = index === "cover" ? null : (Number(index) + artworks.length) % artworks.length;
  const artwork = artworkIndex === null ? coverArtwork : artworks[artworkIndex];
  // Keep the small version visible while the full-size file loads.
  const source = artwork.source ?? `assets/${artwork.file}`;
  lightboxImage.src = thumbnail(artwork);
  const full = new Image();
  full.src = source;
  full.decode().then(() => {
    if ((artworkIndex === null ? coverArtwork : artworks[artworkIndex]) === artwork && lightbox.open) lightboxImage.src = source;
  }).catch(() => { /* Keep the preview if the original is unavailable. */ });
  lightboxImage.alt = artwork.alt;
  lightboxName.textContent = artwork.title;
  lightboxAuthor.textContent = artwork.author;
  document.querySelector("#lightbox-note").textContent = artwork.style + " · " + artwork.note;
  artPosition.textContent = artworkIndex === null ? "Обложка" : `${artworkIndex + 1} / ${artworks.length}`;
}

for (const button of document.querySelectorAll("[data-zoom]")) {
  button.addEventListener("click", () => {
    stopAnimation();
    showArtwork(button.dataset.zoom);
    lightbox.showModal();
  });
}

const previousArt = () => showArtwork((artworkIndex ?? 0) - 1);
const nextArt = () => showArtwork((artworkIndex ?? -1) + 1);
document.querySelector("#art-back").addEventListener("click", previousArt);
document.querySelector("#art-next").addEventListener("click", nextArt);
lightbox.addEventListener("close", () => {
  if (artworkIndex === null) return;
  const page = Math.floor(artworkIndex / tiles.length);
  if (page !== previewPage) showPreview(page);
});
lightbox.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") previousArt();
  else if (event.key === "ArrowRight") nextArt();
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
function openExercise() {
  stopAnimation();
  exercise.showModal();
}
document.querySelector("#exercise-open").addEventListener("click", openExercise);
document.querySelector(".quick-study").addEventListener("click", openExercise);

// Fictional programme and hosts for the Lumen demo.
const eventDetails = [
  ["19:00", "90 минут", "Мира Ветрова", "Нарисуем героиню с нижней точки и вынесем руки зрителя на передний план. Разберём, как меняются пропорции в перспективе и как силуэт на фоне луны направляет взгляд к лицу."],
  ["18:30", "60 минут", "Лев Мирин", "Начнём с тёмного силуэта на фоне города. Зажжём фонарь и проследим, как тёплый свет ложится на руки, ткань и металл."],
  ["20:00", "45 минут", "Ника Таль", "Нарисуем одного героя в трёх палитрах. На каждый вариант дадим себе 12 минут, а в конце сравним, как меняется настроение портрета."]
];
const eventDialog = document.querySelector(".event-detail");
document.querySelectorAll(".event").forEach((card, index) => {
  card.addEventListener("click", () => {
    stopAnimation();
    const [time, duration, host, description] = eventDetails[index];
    eventDialog.querySelector("img").src = card.querySelector("img").src;
    eventDialog.querySelector("h2").textContent = card.querySelector("strong").textContent;
    const date = card.querySelector("time").textContent.split(" ")[0];
    eventDialog.querySelector(".event-when").textContent = date + " января 2027 · " + time + " МСК · " + duration;
    eventDialog.querySelector(".event-description").textContent = description;
    eventDialog.querySelector(".event-host").textContent = "Ведёт " + host + " · Онлайн";
    eventDialog.showModal();
  });
});

const socialHint = document.querySelector(".social-hint");
let hintTimeout;
document.querySelectorAll(".socials button").forEach(button => {
  function showHint(demo) {
    clearTimeout(hintTimeout);
    socialHint.textContent = button.getAttribute("aria-label") + (demo ? " · демо" : "");
    socialHint.classList.add("shown");
    if (demo) hintTimeout = setTimeout(() => socialHint.classList.remove("shown"), 2100);
  }
  button.addEventListener("pointerenter", () => showHint(false));
  button.addEventListener("focus", () => showHint(false));
  button.addEventListener("click", () => showHint(true));
  for (const name of ["pointerleave", "blur"]) {
    button.addEventListener(name, () => socialHint.classList.remove("shown"));
  }
});

const finale = document.querySelector(".practice");
const counters = [...finale.querySelectorAll("dd")].map(dd => ({
  node: dd.firstChild, end: Number(dd.firstChild.nodeValue)
}));
let countFrame;
function countUp() {
  cancelAnimationFrame(countFrame);
  const start = performance.now();
  function tick(now) {
    const t = reducedMotion.matches ? 1 : Math.max(0, Math.min(1, (now - start) / 1550));
    for (const {node, end} of counters) node.nodeValue = Math.round(end * (1 - (1 - t) ** 3));
    if (t < 1) countFrame = requestAnimationFrame(tick);
  }
  tick(start);
}
new IntersectionObserver(([entry]) => {
  if (entry.intersectionRatio >= .53 && !finale.classList.contains("on-stage")) {
    finale.classList.add("on-stage");
    countUp();
  } else if (entry.intersectionRatio < .08) {
    finale.classList.remove("on-stage");
    cancelAnimationFrame(countFrame);
  }
}, { root: canvas, threshold: [.08, .53] }).observe(finale);

for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("close", () => scheduleModule());
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
}
