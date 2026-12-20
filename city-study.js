// Workshop plate in the panorama's native 1920 × 632 coordinate system.
// The same strokes feed the moving pen, the static sketch and the comparison.
const cityStudy = (() => {
  const width = 1920, height = 632, scale = .75;
  const w = width * scale, h = height * scale;
  const phases = [
    { label: "Корабль", start: 3610, duration: 860, shapes: [
      "M181 34 Q199 21 214 39 L417 121 452 113 Q491 69 547 65 Q540 33 579 33 Q600 35 590 60 Q662 82 699 140 L720 170 746 132 771 175 Q876 269 959 274 L921 326 880 322 860 361 827 362 794 392 833 428 789 480 685 441 580 482 537 515 445 424 372 280 222 113 Q205 130 179 102 Q146 111 156 75Z"
    ] },
    { label: "Крыши", start: 4570, duration: 750, shapes: [
      "M580 0H1056 Q1101 87 1216 82 L1182 132 1113 139 1073 224 1038 213 997 316 949 342 917 308 975 272 854 239 780 176 735 135 723 167 672 99Z",
      "M0 445 Q78 405 108 350 L131 389 238 395 277 323 355 372 474 632H0Z",
      "M1262 632L1330 519 Q1295 453 1333 438 L1345 404 1387 410 1403 451 1479 456 1460 503 1920 610V632Z",
      "M1663 0H1797L1774 95 1743 134 1730 242 1634 632H1555L1656 151 1638 127 1678 112Z"
    ] },
    { label: "Ленты", start: 5420, duration: 660, shapes: [
      "M13 632Q19 530 56 470L111 436Q68 516 68 632Z M188 632Q198 477 237 379L314 361Q255 476 245 632Z M318 632L424 530 455 534 377 632Z",
      "M474 632L518 555 553 555 529 632Z M578 482L645 488 653 540 685 534 707 632H593Z M771 632L796 565 866 570 850 632Z M1134 632L1168 545 1219 542 1187 632Z",
      "M1677 560L1920 303V327L1711 567Z M1733 568L1920 395V450L1797 587Z"
    ] },
    { label: "Белые лисы", start: 6180, duration: 750, shapes: [
      "M734 492Q790 486 801 458Q767 470 741 449L770 426 787 430 812 409 838 429Q879 409 926 423L981 390Q970 424 920 435L1002 488Q918 451 876 467L777 525 790 495Z",
      "M916 378L1026 321 1013 353Q1053 354 1061 338L1078 313Q1096 334 1074 358Q1147 270 1202 315Q1295 353 1415 276Q1331 382 1225 373L1102 416 1050 443 981 404 974 386Z",
      "M1071 536Q1099 407 1145 379Q1197 333 1259 404Q1375 338 1477 414Q1390 387 1300 438L1217 464 1161 511 1092 545Z"
    ] },
    { label: "Небо и дальний план", start: 7020, duration: 1180, shapes: [] }
  ];

  // Keep local contrast ridges, then join neighbouring pixels into pen strokes.
  function trace(image) {
    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
    const ctx = sheet.getContext("2d");
    ctx.drawImage(image, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const tone = new Uint8Array(w * h);
    const strength = new Float32Array(w * h);
    const direction = new Int16Array(w * h);
    const edge = new Uint8Array(w * h);
    for (let i = 0; i < tone.length; i++) {
      const p = i * 4;
      tone[i] = (pixels[p] * 3 + pixels[p + 1] * 5 + pixels[p + 2] * 2) / 10;
    }
    for (let y = 1; y < h - 1; y++) {
      for (let i = y * w + 1; i < (y + 1) * w - 1; i++) {
        const a = tone[i + w + 1] - tone[i - w - 1];
        const b = tone[i - w + 1] - tone[i + w - 1];
        const dx = a + b + 2 * (tone[i + 1] - tone[i - 1]);
        const dy = a - b + 2 * (tone[i + w] - tone[i - w]);
        strength[i] = Math.sqrt(dx * dx + dy * dy);
        direction[i] = Math.abs(dx) > 2.4 * Math.abs(dy) ? 1 :
          Math.abs(dy) > 2.4 * Math.abs(dx) ? w : dx * dy > 0 ? w + 1 : w - 1;
      }
    }
    for (let i = w; i < edge.length - w; i++) {
      const d = direction[i], v = strength[i];
      if (v > 34 && v >= strength[i - d] && v > strength[i + d]) edge[i] = 1;
    }

    const steps = [1,w,-1,-w,w+1,w-1,-w+1,-w-1];
    function branch(i) {
      const line = [];
      while (true) {
        let next = 0;
        for (const step of steps) {
          if (edge[i + step] && strength[i + step] > strength[next]) next = i + step;
        }
        if (!next) return line;
        edge[next] = 0;
        line.push(next);
        i = next;
      }
    }
    const lines = [];
    for (let i = 0; i < edge.length; i++) {
      if (!edge[i] || strength[i] < 62) continue;
      edge[i] = 0;
      const points = branch(i).reverse().concat(i, branch(i));
      if (points.length < 5) continue;
      const x = i % w, y = Math.floor(i / w);
      const distance = Math.hypot(x - w * .33, y - h * .4);
      lines.push({ points, distance, weight: Math.min(1, strength[i] / 250) });
    }
    lines.sort((a,b) => a.distance - b.distance);
    const length = lines.reduce((sum,line) => sum + line.points.length, 0);
    let offset = 0;
    for (const line of lines) {
      line.start = 3100 * offset / length;
      offset += line.points.length;
      line.duration = Math.min(420, 65 + line.points.length * 2);
    }
    return lines;
  }

  function prepare(image, sketch) {
    const lines = trace(image);
    let ink, index, active;
    function reset(context) {
      ink = context;
      ink.lineCap = ink.lineJoin = "round";
      ink.fillStyle = "white";
      ink.fillRect(0, 0, width, height);
      index = 0;
      active = [];
    }
    function advance(time) {
      while (index < lines.length && lines[index].start <= time) {
        active.push({ line: lines[index++], drawn: 0 });
      }
      for (let j = active.length - 1; j >= 0; j--) {
        const pen = active[j];
        const { points, weight, start, duration } = pen.line;
        const end = Math.ceil(points.length * Math.min(1, (time - start) / duration));
        if (end <= pen.drawn) continue;
        ink.lineWidth = .86 + 1.5 * weight;
        ink.strokeStyle = "rgba(30,26,28," + (.43 + .52 * weight) + ")";
        ink.beginPath();
        for (let k = Math.max(0, pen.drawn - 1); k < end; k++) {
          const p = points[k];
          ink.lineTo((p % w + .5) / scale, (Math.floor(p / w) + .5) / scale);
        }
        ink.stroke();
        pen.drawn = end;
        if (end === points.length) active.splice(j, 1);
      }
    }
    reset(sketch.getContext("2d"));
    advance(Infinity);
    return { reset, advance };
  }
  return { width, height, phases, prepare };
})();
