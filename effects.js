(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  for (const button of document.querySelectorAll(".solid-button, .outline-button, .header-cta")) {
    button.addEventListener("pointermove", event => {
      if (event.pointerType === "touch") return;
      const bounds = button.getBoundingClientRect();
      button.style.setProperty("--light-x", `${event.clientX - bounds.left}px`);
      button.style.setProperty("--light-y", `${event.clientY - bounds.top}px`);
    });
  }

  function collectInkPixels(group, bounds) {
    const sample = document.createElement("canvas");
    const context = sample.getContext("2d", { willReadFrequently: true });
    const range = document.createRange();
    const particles = [];

    for (const line of group.querySelectorAll(".eyebrow, h1, .hero-intro")) {
      const text = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
      for (let node = text.nextNode(); node; node = text.nextNode()) {
        const style = getComputedStyle(node.parentElement);
        const fontSize = Number.parseFloat(style.fontSize);
        const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const size = Math.max(2, Math.min(7, Math.round(fontSize / 16)));

        for (let index = 0; index < node.length; index += 1) {
          const character = node.data[index];
          if (!character.trim()) continue;

          range.setStart(node, index);
          range.setEnd(node, index + 1);
          const box = range.getBoundingClientRect();

          context.font = font;
          const metrics = context.measureText(character);
          const ascent = metrics.actualBoundingBoxAscent;
          const descent = metrics.actualBoundingBoxDescent;
          const baseline = box.top + (box.height + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
          const left = box.left - metrics.actualBoundingBoxLeft;
          const top = baseline - ascent;
          const width = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
          sample.width = Math.max(1, Math.ceil(width / size));
          sample.height = Math.max(1, Math.ceil((ascent + descent) / size));
          context.scale(1 / size, 1 / size);
          context.font = font;
          context.fillText(character, metrics.actualBoundingBoxLeft, ascent);

          const bitmap = context.getImageData(0, 0, sample.width, sample.height).data;
          const letterDelay = Math.random() * 1190;
          for (let row = 0; row < sample.height; row += 1) {
            for (let col = 0; col < sample.width; col += 1) {
              const alpha = bitmap[(row * sample.width + col) * 4 + 3] / 255;
              if (alpha < .18) continue;

              particles.push({
                x: left - bounds.left + col * size,
                y: top - bounds.top + row * size,
                size,
                alpha,
                color: style.color,
                start: letterDelay + Math.random() * 640,
                driftX: (Math.random() - .5) * size * 5,
                driftY: (Math.random() - .5) * size * 4
              });
            }
          }
        }
      }
    }

    return particles;
  }

  async function revealOpening() {
    const group = document.querySelector(".hero-ink");
    const canvas = group.querySelector(".hero-pixels");
    const context = canvas.getContext("2d");
    if (!context || reducedMotion.matches || Math.abs(document.querySelector(".viewport").scrollLeft) > 2) return;

    group.style.setProperty("--typeset-opacity", "0");
    await document.fonts.ready;

    const bounds = group.getBoundingClientRect();
    if (reducedMotion.matches || bounds.right <= 0) {
      group.style.removeProperty("--typeset-opacity");
      return;
    }

    const particles = collectInkPixels(group, bounds);
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.ceil(bounds.width * scale);
    canvas.height = Math.ceil(bounds.height * scale);
    context.scale(scale, scale);
    canvas.hidden = false;

    let start;
    let frame;

    function finish() {
      cancelAnimationFrame(frame);
      canvas.hidden = true;
      canvas.style.removeProperty("opacity");
      group.style.removeProperty("--typeset-opacity");
      window.removeEventListener("resize", finish);
    }

    function draw(time) {
      start ??= time;
      const elapsed = time - start;
      if (elapsed >= 2770 || reducedMotion.matches) {
        finish();
        return;
      }

      context.clearRect(0, 0, bounds.width, bounds.height);
      for (const pixel of particles) {
        if (elapsed < pixel.start) continue;
        const settled = Math.min(1, (elapsed - pixel.start) / 280);
        context.globalAlpha = pixel.alpha * (.35 + settled * .65);
        context.fillStyle = pixel.color;
        context.fillRect(
          pixel.x + (1 - settled) * pixel.driftX,
          pixel.y + (1 - settled) * pixel.driftY,
          pixel.size - (1 - settled) * .8,
          pixel.size - (1 - settled) * .8
        );
      }

      const sharp = Math.max(0, (elapsed - 2270) / 500);
      group.style.setProperty("--typeset-opacity", sharp);
      canvas.style.opacity = 1 - sharp;
      frame = requestAnimationFrame(draw);
    }

    window.addEventListener("resize", finish);
    frame = requestAnimationFrame(draw);
  }

  revealOpening().catch(() => {
    document.querySelector(".hero-ink").style.removeProperty("--typeset-opacity");
    document.querySelector(".hero-pixels").hidden = true;
  });

  function makeLayer(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return { canvas, context: canvas.getContext("2d") };
  }

  function paintImage(layer, image, fit, yAlign) {
    const { width, height } = layer.canvas;
    const fitScale = fit === "contain" ? Math.min : Math.max;
    const scale = fitScale(width / image.naturalWidth, height / image.naturalHeight);
    const imageWidth = image.naturalWidth * scale;
    const imageHeight = image.naturalHeight * scale;
    layer.context.drawImage(image, (width - imageWidth) / 2, (height - imageHeight) * yAlign, imageWidth, imageHeight);
  }

  // Each stroke gives its start time, horizontal start and end, row, curve, and brush width.
  const inkStrokes = [
    [0, .35, .72, .07, .035, .12],
    [.1, .74, .17, .18, -.03, .17],
    [.23, .18, .83, .31, .035, .18],
    [.35, .8, .15, .43, -.04, .18],
    [.49, .10, .91, .55, .045, .18],
    [.60, .91, .12, .68, -.055, .19],
    [.72, .09, .89, .80, .05, .18],
    [.81, .78, .22, .94, -.05, .19]
  ];

  const colorStrokes = [
    [0, .54, .12, .30, -.15, .25],
    [.1, .47, .96, .30, .12, .27],
    [.17, 1.04, -.04, .11, -.07, .26],
    [.25, -.04, 1.04, .49, .12, .29],
    [.37, .98, -.02, .64, -.10, .28],
    [.50, .09, .93, .78, .13, .30],
    [.65, 1.08, -.08, .95, -.12, .29]
  ];

  function brushMask(layer, strokes, progress) {
    const { canvas, context } = layer;
    const { width, height } = canvas;
    context.clearRect(0, 0, width, height);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.shadowColor = "#000";

    for (const [onset, from, to, row, curve, size] of strokes) {
      const coverage = Math.min(1, Math.max(0, (progress - onset) / .22));
      if (!coverage) continue;

      context.lineWidth = height * size;
      context.shadowBlur = height * size * .17;
      context.beginPath();
      context.moveTo(width * from, height * row);

      for (let index = 1; index <= 18; index += 1) {
        const part = coverage * index / 18;
        const x = from + (to - from) * part;
        const y = row + curve * Math.sin(Math.PI * part);
        context.lineTo(width * x, height * y);
      }

      context.stroke();
    }
  }

  function maskImage(blend, image, mask) {
    const { context, canvas } = blend;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image.canvas, 0, 0);
    context.globalCompositeOperation = "destination-in";
    context.drawImage(mask.canvas, 0, 0);
    context.globalCompositeOperation = "source-over";
    return canvas;
  }

  const study = document.querySelector(".study");
  const studyArt = study.querySelector(".study-art");
  const studyCanvas = study.querySelector(".study-paint");
  const studyContext = studyCanvas.getContext("2d");
  const studyImages = {
    sketch: study.querySelector(".study-sketch"),
    color: study.querySelector(".study-color")
  };
  const controls = document.querySelector(".segmented");
  const choices = [...controls.querySelectorAll("input")];
  const replay = document.querySelector(".study-replay");
  let paintFrame;
  let paintRun = 0;

  function setStudyStage(stage) {
    study.dataset.stage = stage;
    for (const choice of choices) choice.checked = choice.value === stage;
    for (const [name, image] of Object.entries(studyImages)) {
      if (name === stage) image.removeAttribute("aria-hidden");
      else image.setAttribute("aria-hidden", "true");
    }
  }

  function stopPainting() {
    paintRun += 1;
    cancelAnimationFrame(paintFrame);
    studyCanvas.hidden = true;
    study.removeAttribute("aria-busy");
  }

  async function playPainting() {
    stopPainting();
    if (reducedMotion.matches || !studyContext) return;

    const currentRun = paintRun;
    try {
      await Promise.all(Object.values(studyImages).map(image => image.decode()));
    } catch {
      return;
    }
    if (currentRun !== paintRun || reducedMotion.matches) return;

    const bounds = studyArt.getBoundingClientRect();
    const scale = Math.min(1, 680 / Math.max(bounds.width, bounds.height));
    const width = Math.max(1, Math.round((bounds.width - 2) * scale));
    const height = Math.max(1, Math.round((bounds.height - 2) * scale));
    studyCanvas.width = width;
    studyCanvas.height = height;

    const paper = makeLayer(width, height);
    const painted = makeLayer(width, height);
    const mask = makeLayer(width, height);
    const blend = makeLayer(width, height);
    paper.context.fillStyle = "#fff";
    paper.context.fillRect(0, 0, width, height);
    paintImage(paper, studyImages.sketch, "contain", .5);
    paintImage(painted, studyImages.color, "cover", .25);

    setStudyStage("sketch");
    study.setAttribute("aria-busy", "true");
    studyCanvas.hidden = false;
    let start;

    function draw(time) {
      start ??= time;
      const elapsed = time - start;
      if (elapsed >= 5260 || reducedMotion.matches) {
        setStudyStage("color");
        stopPainting();
        return;
      }

      if (elapsed < 2440) {
        studyContext.fillStyle = "#fff";
        studyContext.fillRect(0, 0, width, height);
        brushMask(mask, inkStrokes, elapsed / 1980);
        studyContext.drawImage(maskImage(blend, paper, mask), 0, 0);

        if (elapsed > 1720) {
          studyContext.globalAlpha = Math.min(1, (elapsed - 1720) / 300);
          studyContext.drawImage(paper.canvas, 0, 0);
          studyContext.globalAlpha = 1;
        }
      } else {
        const progress = (elapsed - 2440) / 2820;
        studyContext.drawImage(paper.canvas, 0, 0);
        brushMask(mask, colorStrokes, progress);
        studyContext.filter = `saturate(${.55 + progress * .45})`;
        studyContext.drawImage(maskImage(blend, painted, mask), 0, 0);
        studyContext.filter = "none";

        if (progress > .82) {
          studyContext.globalAlpha = (progress - .82) / .18;
          studyContext.drawImage(painted.canvas, 0, 0);
          studyContext.globalAlpha = 1;
        }
      }

      paintFrame = requestAnimationFrame(draw);
    }

    paintFrame = requestAnimationFrame(draw);
  }

  let paintingEntry;
  const observer = new IntersectionObserver(entries => {
    clearTimeout(paintingEntry);
    if (!entries.some(entry => entry.intersectionRatio >= .72)) return;
    paintingEntry = setTimeout(() => {
      stopWatchingStudio();
      playPainting();
    }, 190);
  }, { root: document.querySelector(".viewport"), threshold: .72 });

  function stopWatchingStudio() {
    clearTimeout(paintingEntry);
    observer.disconnect();
  }

  function updateReplay() {
    replay.hidden = reducedMotion.matches || !studyContext;
  }

  controls.addEventListener("change", event => {
    stopWatchingStudio();
    stopPainting();
    setStudyStage(event.target.value);
    if (!reducedMotion.matches) studyArt.animate([{ opacity: .58 }, { opacity: 1 }], { duration: 250, easing: "ease-out" });
  });
  replay.addEventListener("click", () => {
    stopWatchingStudio();
    playPainting();
  });
  window.addEventListener("resize", () => {
    if (!studyCanvas.hidden) {
      setStudyStage("color");
      stopPainting();
    }
  });
  reducedMotion.addEventListener("change", updateReplay);
  updateReplay();
  if (!replay.hidden) observer.observe(document.querySelector(".studio"));
})();
