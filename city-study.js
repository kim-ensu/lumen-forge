// All positions use the original painting's 1920 × 632 frame.
const cityStudy = (() => {
  const width = 1920, height = 632;
  const inkDuration = 4100;
  const phases = [
    { label: "Корабль", start: 4800, duration: 860, shapes: [
      "M181 34 Q199 21 214 39 L417 121 452 113 Q491 69 547 65 Q540 33 579 33 Q600 35 590 60 Q662 82 699 140 L720 170 746 132 771 175 Q876 269 959 274 L921 326 880 322 860 361 827 362 794 392 833 428 789 480 685 441 580 482 537 515 445 424 372 280 222 113 Q205 130 179 102 Q146 111 156 75Z"
    ] },
    { label: "Крыши", start: 5760, duration: 750, shapes: [
      "M580 0H1056 Q1101 87 1216 82 L1182 132 1113 139 1073 224 1038 213 997 316 949 342 917 308 975 272 854 239 780 176 735 135 723 167 672 99Z",
      "M0 445 Q78 405 108 350 L131 389 238 395 277 323 355 372 474 632H0Z",
      "M1262 632L1330 519 Q1295 453 1333 438 L1345 404 1387 410 1403 451 1479 456 1460 503 1920 610V632Z",
      "M1663 0H1797L1774 95 1743 134 1730 242 1634 632H1555L1656 151 1638 127 1678 112Z"
    ] },
    { label: "Ленты", start: 6610, duration: 660, shapes: [
      "M13 632Q19 530 56 470L111 436Q68 516 68 632Z M188 632Q198 477 237 379L314 361Q255 476 245 632Z M318 632L424 530 455 534 377 632Z",
      "M474 632L518 555 553 555 529 632Z M578 482L645 488 653 540 685 534 707 632H593Z M771 632L796 565 866 570 850 632Z M1134 632L1168 545 1219 542 1187 632Z",
      "M1677 560L1920 303V327L1711 567Z M1733 568L1920 395V450L1797 587Z"
    ] },
    { label: "Белые лисы", start: 7370, duration: 750, shapes: [
      "M734 492Q790 486 801 458Q767 470 741 449L770 426 787 430 812 409 838 429Q879 409 926 423L981 390Q970 424 920 435L1002 488Q918 451 876 467L777 525 790 495Z",
      "M916 378L1026 321 1013 353Q1053 354 1061 338L1078 313Q1096 334 1074 358Q1147 270 1202 315Q1295 353 1415 276Q1331 382 1225 373L1102 416 1050 443 981 404 974 386Z",
      "M1071 536Q1099 407 1145 379Q1197 333 1259 404Q1375 338 1477 414Q1390 387 1300 438L1217 464 1161 511 1092 545Z"
    ] },
    { label: "Небо и дальний план", start: 8210, duration: 1180, shapes: [] }
  ];

  // Only the timing mask is sampled. The full-resolution ink image stays under
  // the canvas, so the animation and the comparison show exactly the same lines.
  const w = 1086, h = 362;
  function prepare(sketch) {
    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
    const ctx = sheet.getContext("2d");
    ctx.drawImage(sketch, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const ink = new Uint8Array(w * h);
    for (let i = 0; i < ink.length; i++) ink[i] = pixels[4 * i] < 228;

    // Place the first strokes on the people, hull and canopy, then the foxes,
    // foreground and distant roofs. Coordinates are in the timing mask.
    const starts = [
      [424,130,0], [350,150,230], [228,83,405], [323,39,580],
      [114,29,720], [257,196,985], [403,209,1210],
      [519,218,1590], [421,260,1840], [671,188,2040], [731,127,2200],
      [104,256,2500], [331,297,2660], [757,254,2880], [972,72,3070],
      [553,65,3380], [28,97,3590], [868,305,3690], [1058,235,3860]
    ];
    const frames = Array.from({ length: 280 }, () => []);
    const seeds = frames.map(() => []);
    // Order the strokes by subject, with a short delay for peripheral details.
    for (let i = 0; i < ink.length; i++) {
      if (!ink[i]) continue;
      const x = i % w, y = Math.floor(i / w);
      let nearest = Infinity, start = 0;
      for (const [px,py,t] of starts) {
        const d = (x - px) ** 2 + (y - py) ** 2;
        if (d < nearest) { nearest = d; start = t; }
      }
      const time = start + Math.min(425, Math.sqrt(nearest) * 4);
      seeds[Math.floor(time * (frames.length - 1) / 4300)].push(i);
    }

    // Follow one ink strand at a time, favouring the current direction at
    // junctions. Bound the run so a solid shadow fills with several pen passes.
    const turns = [0,1,-1,2,-2,3,-3,4];
    const steps = [1,w+1,w,w-1,-1,-w-1,-w,1-w];
    seeds.forEach((group, first) => {
      for (let i of group) {
        if (!ink[i]) continue;
        let direction = 0;
        for (let k = 0; k < 120; k++) {
          ink[i] = 0;
          const frame = Math.min(frames.length - 1, first + Math.floor(k / 6));
          frames[frame].push(i);
          let next = -1;
          for (const turn of turns) {
            const angle = (direction + turn + 8) % 8;
            const n = i + steps[angle];
            if (ink[n] && Math.abs(n % w - i % w) <= 1) {
              next = n;
              direction = angle;
              break;
            }
          }
          if (next < 0) break;
          i = next;
        }
      }
    });
    return frames;
  }

  function startDrawing(context, frames) {
    context.canvas.width = w;
    context.canvas.height = h;
    const paper = context.createImageData(w,h);
    paper.data.fill(255);
    context.putImageData(paper,0,0);
    let next = 0;
    return elapsed => {
      const limit = Math.min(frames.length, Math.ceil(elapsed / inkDuration * frames.length));
      if (limit <= next) return;
      while (next < limit) {
        for (const i of frames[next++]) {
          // Clear the antialiased fringe as well as the centre of a stroke.
          for (let row = i - w; row <= i + w; row += w) {
            if (row < 0 || row >= w * h) continue;
            paper.data[4 * row + 3] = 0;
            if (i % w > 0) paper.data[4 * (row - 1) + 3] = 0;
            if (i % w < w - 1) paper.data[4 * (row + 1) + 3] = 0;
          }
        }
      }
      if (next === frames.length) context.clearRect(0,0,w,h);
      else context.putImageData(paper,0,0);
    };
  }

  return { width, height, phases, prepare, startDrawing };
})();
