document.documentElement.classList.remove("no-js");

const canvas = document.querySelector(".viewport");
const track = document.querySelector(".track");
const chapters = Array.from(document.querySelectorAll(".chapter"));
const timeline = document.querySelector(".timeline");
const headerLinks = Array.from(document.querySelectorAll(".chapter-nav a, .header-cta"));
const timelineLinks = Array.from(timeline.querySelectorAll("a"));
const chapterNumber = document.querySelector("#current-chapter");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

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
  const nextChapter = Math.round(progress * (chapters.length - 1));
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
    track.style.setProperty("--velocity", "0px");
    animationFrame = 0;
    lastFrame = 0;
    return;
  }

  position += diff * (1 - Math.exp(-elapsed / 116));
  canvas.scrollLeft = position;
  const drift = Math.max(-32, Math.min(32, diff * .075));
  track.style.setProperty("--velocity", `${drift.toFixed(2)}px`);
  animationFrame = requestAnimationFrame(animateFrame);
}

function stopAnimation() {
  cancelAnimationFrame(animationFrame);
  lastFrame = 0;
  animationFrame = 0;
  position = canvas.scrollLeft;
  target = position;
  track.style.setProperty("--velocity", "0px");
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
  moveTo((animationFrame ? target : canvas.scrollLeft) + distance);
}, { passive: false });

canvas.addEventListener("scroll", updateProgress, { passive: true });
canvas.addEventListener("pointerdown", stopAnimation, { passive: true });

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
reducedMotion.addEventListener("change", stopAnimation);
openChapter(chapterFor(location.hash) ?? chapters[0], true);

const modules = {
  foundation: {
    image: "foundation-sketch.jpg",
    alt: "Линейный эскиз персонажа в профиль",
    author: "Kan Liu",
    description: "Собираем сложный объект из простых форм. Рисуем с натуры и проверяем, читается ли силуэт с первого взгляда."
  },
  light: {
    image: "dawnbringer.jpg",
    alt: "Контрастный свет на доспехах героини",
    author: "Bo Chen",
    description: "Строим объём светом и тенью. Подбираем палитру и направляем взгляд яркостью и температурой цвета."
  },
  character: {
    image: "tying-hair.jpg",
    alt: "Девушка завязывает волосы, сидя на летательной машине",
    author: "Kan Liu",
    description: "Ищем позу, костюм и детали, которые рассказывают о герое. Доводим один эскиз до цветной иллюстрации."
  },
  world: {
    image: "skylines.jpg",
    alt: "Панорама города с кораблём над крышами",
    author: "Kan Liu",
    description: "Задаём перспективу, распределяем планы и выбираем главный акцент. Собираем законченную сцену."
  }
};

const moduleButtons = document.querySelectorAll(".module");
const moduleFrame = document.querySelector(".module-image");
const moduleImage = moduleFrame.querySelector("img");
const moduleCredit = document.querySelector(".module-credit");
const moduleDescription = document.querySelector(".module-description");

for (const button of moduleButtons) {
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-pressed") === "true") return;
    const key = button.dataset.module;
    const module = modules[key];

    for (const item of moduleButtons) item.setAttribute("aria-pressed", String(item === button));
    moduleFrame.dataset.moduleImage = key;
    moduleImage.src = `assets/${module.image}`;
    moduleImage.alt = module.alt;
    moduleCredit.textContent = module.author;
    moduleDescription.textContent = module.description;

    if (!reducedMotion.matches) {
      for (const animation of moduleImage.getAnimations()) animation.cancel();
      moduleImage.animate([{ opacity: .3 }, { opacity: 1 }], { duration: 310, easing: "ease-out" });
    }
  });
}

const artworks = [
  { file: "batibat.jpg", title: "Batibat", author: "John Patrick Ganas", alt: "Фигура с ветвями, напоминающими руки, на фиолетовом фоне" },
  { file: "woodland-knight.jpg", title: "Рыцарь в лесу", author: "Haiyang", alt: "Закованный в доспехи рыцарь в тёмной лесной чаще" },
  { file: "tying-hair.jpg", title: "Tying Hair", author: "Kan Liu", alt: "Девушка завязывает волосы, сидя на летательной машине" },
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

function showArtwork(index) {
  artworkIndex = (index + artworks.length) % artworks.length;
  const artwork = artworks[artworkIndex];
  lightboxImage.src = `assets/${artwork.file}`;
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
lightbox.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") showArtwork(artworkIndex - 1);
  else if (event.key === "ArrowRight") showArtwork(artworkIndex + 1);
  else return;
  event.preventDefault();
});

const exercise = document.querySelector("#exercise");
document.querySelector("#exercise-open").addEventListener("click", () => {
  stopAnimation();
  exercise.showModal();
});

for (const dialog of document.querySelectorAll("dialog")) {
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
}
