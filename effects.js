(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const viewport = document.querySelector(".viewport");

  for (const button of document.querySelectorAll(".solid-button, .outline-button, .header-cta")) {
    button.addEventListener("pointermove", event => {
      if (event.pointerType === "touch") return;
      const bounds = button.getBoundingClientRect();
      button.style.setProperty("--light-x", `${event.clientX - bounds.left}px`);
      button.style.setProperty("--light-y", `${event.clientY - bounds.top}px`);
    });
  }

  function prepareTitle(title) {
    title.classList.add("animated-title");
    let fill = document.createElement("span");
    const lines = [fill];

    for (const node of Array.from(title.childNodes)) {
      if (node.nodeName === "BR") {
        node.remove();
        fill = document.createElement("span");
        lines.push(fill);
      } else {
        fill.append(node);
      }
    }

    for (const content of lines) {
      const row = document.createElement("span");
      row.className = "title-line";
      content.className = "title-fill";
      const guide = content.cloneNode(true);
      guide.className = "title-guide";
      guide.setAttribute("aria-hidden", "true");
      const outline = content.cloneNode(true);
      outline.className = "title-contour";
      outline.setAttribute("aria-hidden", "true");
      row.append(guide, outline, content);
      if (title.childElementCount) title.append(document.createTextNode(" "));
      title.append(row);
    }
  }

  // The cover and direct links keep the timed ink reveal on first load.
  // Subsequent fills follow the canvas in both directions, including touch drags.
  const headings = [...viewport.querySelectorAll(".chapter")].map((chapter, i) => {
    const title = chapter.querySelector("h1, h2");
    prepareTitle(title);
    if (Math.abs(viewport.scrollLeft / viewport.clientWidth - i) < .02) {
      chapter.classList.add("title-entered");
      title.addEventListener("animationend", e => {
        if (e.target === title.lastElementChild.querySelector(".title-fill")) {
          chapter.classList.remove("title-entered");
        }
      });
    }
    return { chapter, title, progress: -1 };
  });

  function scrubInk() {
    const position = viewport.scrollLeft / viewport.clientWidth;
    headings.forEach((item, index) => {
      const progress = Math.max(0, Math.min(1, (position - index + .82) / .77));
      if (item.progress === progress) return;
      if (item.progress !== -1) item.chapter.classList.remove("title-entered");
      item.progress = progress;
      item.title.style.setProperty("--ink-progress", progress.toFixed(4));
    });
  }
  scrubInk();
  viewport.addEventListener("scroll", scrubInk, { passive: true });
  window.addEventListener("resize", scrubInk);

  const skinOutline = [
    `M492 471 C511 437 531 411 567 384 C609 356 627 352 641 328
     C663 350 677 365 703 372 L727 435 C741 462 728 511 704 545 L681 565
     L684 624 C696 648 706 680 712 723 L714 806
     C681 826 652 830 619 841 C573 839 535 821 506 806 L509 730
     C509 703 518 680 536 657 L542 612 L536 585 C517 571 507 554 499 535 Z`,
    `M476 690 C441 696 402 695 368 715 C337 740 335 796 326 851
     L302 959 C315 1004 332 1025 362 1033 L396 1024 L428 974
     C425 942 414 922 427 886 C435 860 451 849 466 828
     L481 758 L478 728 Z`,
    `M748 661 C788 666 816 677 850 692 C884 706 911 760 921 807
     C935 852 937 890 945 913 L961 964 C951 991 917 1013 890 1022
     C862 1018 847 994 836 961 L816 905 C803 873 789 843 774 813
     L759 760 Z`,
    `M473 1010 C553 999 609 998 665 1008 L770 1038
     C758 1071 753 1100 761 1126 L782 1219 C724 1198 666 1193 607 1176
     C546 1162 488 1152 433 1146 C441 1111 463 1081 469 1053 Z`
  ];

  const clothingOutline = [
    `M472 680 L520 657 L524 707 L503 727 L497 797
     C527 817 572 837 616 844 C653 831 687 822 713 797
     L715 723 L708 646 L737 652 L754 704 L758 777 L782 820
     C805 852 820 891 818 927 C821 959 799 1013 774 1043
     C688 1025 602 997 511 1012 L450 1020 C432 984 421 960 420 917
     C421 882 441 853 462 828 L476 781 L484 727 L476 714 Z`,
    `M161 918 L248 966 L289 955 C312 988 336 1028 365 1035
     C388 1029 403 1013 424 985 L437 1032 C430 1071 406 1116 388 1149
     L342 1167 L308 1224 L279 1217 L241 1257 L231 1300 L198 1244
     L199 1195 L151 1136 L167 1077 L209 1033 Z`,
    `M811 1007 L841 969 C855 1001 869 1022 895 1024
     C920 1018 955 994 962 957 L1058 922 L1030 960
     C1060 986 1085 1050 1107 1139 L1057 1180 L1040 1245
     L1006 1270 L952 1260 L928 1225 L975 1175 L991 1108 L962 1080
     L899 1110 L852 1168 L808 1234 L774 1226 C753 1164 754 1091 777 1045 Z`,
    `M393 1160 C455 1140 540 1157 625 1180 L741 1206 L797 1244
     L827 1303 L842 1392 C833 1485 830 1584 837 1680 L216 1680
     L223 1532 L239 1438 L242 1370 L281 1299 L318 1244 L343 1226 Z`
  ];

  const hairOutline = [
    `M659 243 C668 229 706 242 722 264 C750 297 765 336 767 374
     C770 399 783 420 812 444 L774 435 C782 451 804 473 823 488
     L784 474 L814 524 L802 535 L811 548 C794 567 780 580 757 589
     L715 606 L683 593 L681 563 C711 550 734 501 734 460
     L725 422 L695 376 C670 361 653 344 641 328
     C659 302 667 267 659 243 Z`,
    `M640 328 C615 358 566 375 540 411 C526 439 512 455 495 469
     C496 510 511 549 539 582 L541 604 C504 610 483 597 466 579
     L472 598 L438 577 L417 550 L397 560 L417 518 L402 520 L434 480
     L393 481 C407 466 437 448 447 422 L406 443 C438 413 449 392 445 361
     L404 373 C455 349 471 312 499 290 C530 264 557 234 588 221
     C616 207 643 210 656 232 C674 257 658 302 640 328 Z`
  ];

  const detailOutline = [
    `M707 637 C701 611 711 591 742 586 C771 586 788 603 790 628
     L776 671 L752 666 L738 652 L718 649 Z
     M429 692 C413 677 414 650 426 627 C437 603 459 595 481 604
     C502 613 511 636 520 660 L483 679 L469 687 L454 694 Z`,
    `M335 1157 C379 1132 461 1140 532 1157 C632 1178 731 1199 790 1232
     L779 1284 C713 1254 614 1230 517 1212 C462 1195 386 1193 347 1218 Z`,
    `M905 1075 C931 1065 959 1077 978 1091 C993 1111 991 1153 980 1179
     L923 1243 L892 1308 L849 1371 L817 1391 L785 1458 L756 1465 L774 1374
     L797 1308 L785 1293 L807 1221 L831 1205 L855 1135 C871 1101 881 1086 905 1075 Z`,
    `M797 884 C831 910 862 919 908 935 L946 926 L956 946
     C933 952 922 952 904 944 C865 931 825 927 799 905 Z
     M501 578 L567 545 Q575 542 580 550 L515 588 Q507 594 501 578 Z`,
    `M239 1239 C248 1225 278 1213 301 1211 L324 1233
     C311 1258 292 1280 278 1302 L250 1354 L233 1413
     C232 1455 221 1486 203 1505 L173 1510 C178 1477 183 1447 200 1411
     L224 1354 L236 1287 Z`
  ];

  const colorPhases = [
    { label: "Кожа", start: 3610, duration: 720, shapes: skinOutline },
    { label: "Одежда", start: 4490, duration: 710, shapes: clothingOutline },
    { label: "Волосы", start: 5350, duration: 630, shapes: hairOutline },
    { label: "Детали", start: 6100, duration: 650, shapes: detailOutline },
    { label: "Фон", start: 6860, duration: 940, shapes: [] }
  ];

  function layer(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext("2d");
  }

  function fade(value) {
    const position = Math.max(0, Math.min(1, value));
    return position * position * (3 - 2 * position);
  }

  function advanceInk(mask, drawing, elapsed) {
    const { active } = drawing;

    while (drawing.next < studyStrokes.length && studyStrokes[drawing.next][0] <= elapsed) {
      active.push({ stroke: studyStrokes[drawing.next], drawn: 0 });
      drawing.next += 1;
    }

    for (let index = active.length - 1; index >= 0; index -= 1) {
      const trace = active[index];
      const [start, duration, points] = trace.stroke;
      const progress = Math.min(1, (elapsed - start) / duration);
      const limit = 1 + Math.floor(progress * (points.length - 1));

      for (; trace.drawn < limit; trace.drawn += 1) {
        const [x, y, radius] = points[trace.drawn];
        mask.beginPath();
        if (trace.drawn === 0) {
          mask.arc(x, y, radius, 0, Math.PI * 2);
          mask.fill();
        } else {
          const [lastX, lastY, lastRadius] = points[trace.drawn - 1];
          mask.lineWidth = radius + lastRadius;
          mask.moveTo(lastX, lastY);
          mask.lineTo(x, y);
          mask.stroke();
        }
      }

      if (trace.drawn === points.length) active.splice(index, 1);
    }
  }

  function colorRegions(context, image, framing, phases, elapsed) {
    let current = "Линии";

    for (const phase of phases) {
      if (elapsed < phase.start) break;
      current = phase.label;

      if (!phase.paths.length) {
        context.save();
        context.globalAlpha = fade((elapsed - phase.start) / phase.duration);
        context.setTransform(framing.scale, 0, 0, framing.scale, framing.x, framing.y);
        context.drawImage(image, 0, 0);
        context.restore();
        continue;
      }

      phase.paths.forEach((path, index) => {
        const delay = index * 65;
        const alpha = fade((elapsed - phase.start - delay) / (phase.duration - delay));
        if (!alpha) return;
        context.save();
        context.globalAlpha = alpha;
        context.setTransform(framing.scale, 0, 0, framing.scale, framing.x, framing.y);
        context.clip(path);
        context.drawImage(image, 0, 0);
        context.restore();
      });
    }

    return current;
  }

  const study = document.querySelector(".study");
  const studyArt = study.querySelector(".study-art");
  const studyCanvas = study.querySelector(".study-paint");
  const status = study.querySelector(".study-phase");
  const studyContext = studyCanvas.getContext("2d");
  const character = {
    sketch: study.querySelector(".study-sketch"),
    color: study.querySelector(".study-color")
  };
  const city = {
    sketch: study.querySelector(".city-sketch"),
    color: study.querySelector(".city-color")
  };
  let studyImages, cityPen;
  function prepareCity() {
    if (studyImages !== city || !city.color.naturalWidth) return;
    try {
      cityPen ??= cityStudy.prepare(city.color, city.sketch);
      if (studyCanvas.hidden) cityPen.renderSketch();
    } catch {
      // Browsers can block canvas pixel reads when opening index.html via file://.
      setStudyStage("color");
      replay.hidden = true;
    }
  }
  city.color.addEventListener("load", prepareCity);
  const controls = document.querySelector(".segmented");
  const choices = [...controls.querySelectorAll("input")];
  const replay = document.querySelector(".study-replay");
  const split = study.querySelector(".comparison input");
  split.addEventListener("input", () => study.style.setProperty("--split", split.value + "%"));
  let paintFrame;
  let paintRun = 0;

  function setStudyStage(stage) {
    study.dataset.stage = stage;
    for (const choice of choices) choice.checked = choice.value === stage;
    for (const [name, image] of Object.entries(studyImages)) {
      if (name === stage || stage === "compare") image.removeAttribute("aria-hidden");
      else image.setAttribute("aria-hidden", "true");
    }
  }

  function stopPainting() {
    paintRun += 1;
    cancelAnimationFrame(paintFrame);
    studyCanvas.hidden = true;
    status.hidden = true;
    status.textContent = "";
    if (studyImages === city) cityPen?.renderSketch();
  }

  function paintCity() {
    prepareCity();
    if (!cityPen) return;
    const { width, height, phases } = cityStudy;
    studyCanvas.width = city.sketch.width;
    studyCanvas.height = city.sketch.height;
    cityPen.reset(studyContext);
    const framing = { x: 0, y: 0, scale: studyCanvas.width / width };
    const regions = phases.map(phase => ({ ...phase, paths: phase.shapes.map(d => new Path2D(d)) }));
    const last = regions.at(-1);
    setStudyStage("drawing");
    status.textContent = "Линии";
    status.hidden = studyCanvas.hidden = false;
    let start;
    function draw(time) {
      start ??= time;
      const elapsed = time - start;
      if (elapsed >= last.start + last.duration || reducedMotion.matches) {
        setStudyStage("color");
        stopPainting();
        return;
      }
      if (elapsed < regions[0].start) {
        cityPen.advance(elapsed);
      } else {
        studyContext.drawImage(city.sketch, 0, 0, width, height);
        const label = colorRegions(studyContext, city.color, framing, regions, elapsed);
        if (status.textContent !== label) status.textContent = label;
      }
      paintFrame = requestAnimationFrame(draw);
    }
    paintFrame = requestAnimationFrame(draw);
  }

  async function playPainting() {
    stopPainting();
    if (replay.hidden) {
      setStudyStage("color");
      return;
    }

    setStudyStage("blank");
    const currentRun = paintRun;
    try {
      if (studyImages === city) await city.color.decode();
      else await Promise.all(Object.values(studyImages).map(image => image.decode()));
    } catch {
      if (currentRun !== paintRun) return;
      stopWatchingStudy();
      setStudyStage(studyImages.color.naturalWidth ? "color" : "sketch");
      return;
    }
    if (currentRun !== paintRun || reducedMotion.matches) return;
    stopWatchingStudy();
    if (studyImages === city) return paintCity();

    const bounds = studyArt.getBoundingClientRect();
    const resolution = Math.min(1.3, 840 / Math.max(bounds.width, bounds.height));
    const width = Math.max(1, Math.round((bounds.width - 2) * resolution));
    const height = Math.max(1, Math.round((bounds.height - 2) * resolution));
    studyCanvas.width = width;
    studyCanvas.height = height;

    const { sketch, color } = studyImages;
    const scale = Math.max(width / color.naturalWidth, height / color.naturalHeight);
    const framing = { scale, x: (width - color.naturalWidth * scale) / 2, y: (height - color.naturalHeight * scale) * .25 };

    // The supplied sketch sits a little lower and wider in the finished composition.
    const sketchX = framing.x + 64 * scale;
    const sketchY = framing.y + 167 * scale;
    const sketchWidth = sketch.naturalWidth * 1.11 * scale;
    const sketchHeight = sketch.naturalHeight * 1.21 * scale;
    const mask = layer(width, height);
    const traced = layer(width, height);
    mask.setTransform(scale * 2.22, 0, 0, scale * 2.42, sketchX, sketchY);
    mask.lineCap = "round";
    mask.lineJoin = "round";

    const drawing = { next: 0, active: [] };
    const phases = colorPhases.map(phase => ({ ...phase, paths: phase.shapes.map(shape => new Path2D(shape)) }));
    const last = phases.at(-1);
    let start;

    setStudyStage("sketch");
    studyContext.fillStyle = "#fff";
    studyContext.fillRect(0, 0, width, height);
    status.textContent = "Линии";
    status.hidden = false;
    studyCanvas.hidden = false;

    function draw(time) {
      start ??= time;
      const elapsed = time - start;
      if (elapsed >= last.start + last.duration || reducedMotion.matches) {
        setStudyStage("color");
        stopPainting();
        return;
      }

      studyContext.fillRect(0, 0, width, height);

      if (elapsed < 3540) {
        advanceInk(mask, drawing, elapsed);
        traced.clearRect(0, 0, width, height);
        traced.drawImage(sketch, sketchX, sketchY, sketchWidth, sketchHeight);
        traced.globalCompositeOperation = "destination-in";
        traced.drawImage(mask.canvas, 0, 0);
        traced.globalCompositeOperation = "source-over";
        studyContext.drawImage(traced.canvas, 0, 0);
        studyContext.globalAlpha = fade((elapsed - 3220) / 320);
      }

      if (studyContext.globalAlpha) studyContext.drawImage(sketch, sketchX, sketchY, sketchWidth, sketchHeight);
      studyContext.globalAlpha = 1;
      const label = colorRegions(studyContext, color, framing, phases, elapsed);
      if (status.textContent !== label) status.textContent = label;
      paintFrame = requestAnimationFrame(draw);
    }

    paintFrame = requestAnimationFrame(draw);
  }

  // Keep the paper blank until the artwork itself is in view, even on a slow connection.
  const threshold = .3;
  let pending;
  const studyObserver = new IntersectionObserver(entries => {
    clearTimeout(pending);
    if (entries.at(-1).intersectionRatio < threshold) {
      stopPainting();
      return;
    }
    pending = setTimeout(playPainting, 190);
  }, { root: viewport, threshold });

  function stopWatchingStudy() {
    clearTimeout(pending);
    studyObserver.disconnect();
  }

  function updateReplay() {
    const missing = studyImages === city ? typeof cityStudy === "undefined" : typeof studyStrokes === "undefined";
    replay.hidden = reducedMotion.matches || !studyContext || missing;
    if (replay.hidden && study.dataset.stage === "blank") {
      stopWatchingStudy();
      stopPainting();
      setStudyStage("color");
    }
  }

  function openStudy() {
    stopWatchingStudy();
    stopPainting();
    studyImages = document.documentElement.dataset.edition === "book" ? city : character;
    setStudyStage("blank");
    updateReplay();
    prepareCity();
    if (!replay.hidden) studyObserver.observe(studyArt);
  }
  openStudy();
  document.addEventListener("editionchange", openStudy);
  controls.addEventListener("change", event => {
    stopWatchingStudy();
    stopPainting();
    setStudyStage(event.target.value);
    if (!reducedMotion.matches) studyArt.animate([{ opacity: .58 }, { opacity: 1 }], { duration: 250, easing: "ease-out" });
  });
  replay.addEventListener("click", () => {
    stopWatchingStudy();
    playPainting();
  });
  window.addEventListener("resize", () => {
    if (studyImages === city) {
      // The animated pen shares the sketch renderer. Finish its stroke before resizing.
      if (studyCanvas.hidden) cityPen?.renderSketch();
    } else if (!studyCanvas.hidden) {
      setStudyStage("color");
      stopPainting();
    }
  });
  reducedMotion.addEventListener("change", updateReplay);
})();
