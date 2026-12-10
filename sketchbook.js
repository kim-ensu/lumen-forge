(() => {
  const canvas = document.querySelector(".sketch-surface");
  const paper = canvas.parentElement;
  const context = canvas.getContext("2d");
  const palette = [...document.querySelectorAll(".sketch-palette button")];
  const undo = document.querySelector("#sketch-undo");
  const clear = document.querySelector("#sketch-clear");
  const save = document.querySelector("#sketch-save");
  if (!context) return;

  const history = [];
  const cursor = { x: .5, y: .5 };
  let ink = palette[0].dataset.ink;
  let strokes = [];
  let current = null;
  let pointer = null;
  let frame = 0;
  let width = 1;
  let height = 1;

  function render() {
    frame = 0;
    context.clearRect(0, 0, width, height);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = Math.max(2.2, Math.min(3.2, width / 180));

    for (const { color, points } of strokes) {
      const first = points[0];
      context.strokeStyle = context.fillStyle = color;
      context.beginPath();

      if (points.length === 1) {
        context.arc(first.x * width, first.y * height, context.lineWidth / 2, 0, Math.PI * 2);
        context.fill();
        continue;
      }

      context.moveTo(first.x * width, first.y * height);
      for (let index = 1; index < points.length - 1; index += 1) {
        const point = points[index];
        const next = points[index + 1];
        context.quadraticCurveTo(point.x * width, point.y * height, (point.x + next.x) * width / 2, (point.y + next.y) * height / 2);
      }
      const last = points.at(-1);
      context.lineTo(last.x * width, last.y * height);
      context.stroke();
    }
  }

  function refresh() {
    paper.toggleAttribute("data-filled", strokes.length > 0);
    undo.disabled = !history.length;
    clear.disabled = save.disabled = !strokes.length;
    if (!frame) frame = requestAnimationFrame(render);
  }

  function startStroke(point) {
    history.push(strokes);
    current = { color: ink, points: [point] };
    strokes = [...strokes, current];
    refresh();
  }

  function clamp(value) {
    return Math.max(0, Math.min(1, value));
  }

  function pointFrom(event, bounds) {
    return {
      x: clamp((event.clientX - bounds.left) / bounds.width),
      y: clamp((event.clientY - bounds.top) / bounds.height)
    };
  }

  canvas.addEventListener("pointerdown", event => {
    if (pointer !== null || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    paper.dataset.input = "pointer";
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    startStroke(pointFrom(event, canvas.getBoundingClientRect()));
  });

  canvas.addEventListener("pointermove", event => {
    if (event.pointerId !== pointer || !current) return;
    const bounds = canvas.getBoundingClientRect();
    const samples = event.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [event]) current.points.push(pointFrom(sample, bounds));
    if (!frame) frame = requestAnimationFrame(render);
  });

  function finishPointer(event) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    current = null;
  }

  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(event, finishPointer);
  }

  canvas.addEventListener("focus", () => { paper.dataset.input = "keyboard"; });
  canvas.addEventListener("blur", () => { if (pointer === null) current = null; });
  canvas.addEventListener("keyup", event => { if (event.key === "Shift" && pointer === null) current = null; });

  canvas.addEventListener("keydown", event => {
    if (pointer !== null) return;
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction) return;
    event.preventDefault();
    paper.dataset.input = "keyboard";
    if (event.shiftKey && !current) startStroke({ ...cursor });
    cursor.x = clamp(cursor.x + direction[0] * 5 / width);
    cursor.y = clamp(cursor.y + direction[1] * 5 / height);
    paper.style.setProperty("--pen-x", `${cursor.x * 100}%`);
    paper.style.setProperty("--pen-y", `${cursor.y * 100}%`);
    if (current && event.shiftKey) {
      current.points.push({ ...cursor });
      if (!frame) frame = requestAnimationFrame(render);
    }
  });

  for (const swatch of palette) {
    swatch.addEventListener("click", () => {
      ink = swatch.dataset.ink;
      for (const button of palette) button.setAttribute("aria-pressed", String(button === swatch));
    });
  }

  undo.addEventListener("click", () => {
    if (!history.length || pointer !== null) return;
    current = null;
    strokes = history.pop();
    refresh();
  });

  clear.addEventListener("click", () => {
    if (!strokes.length || pointer !== null) return;
    history.push(strokes);
    current = null;
    strokes = [];
    refresh();
  });

  save.addEventListener("click", () => {
    if (!strokes.length) return;
    if (frame) cancelAnimationFrame(frame);
    render();
    const output = document.createElement("canvas");
    output.width = canvas.width;
    output.height = canvas.height;
    const image = output.getContext("2d");
    image.fillStyle = "#f3eee1";
    image.fillRect(0, 0, output.width, output.height);
    image.drawImage(canvas, 0, 0);

    output.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "lumen-forge-sketch.png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  });

  new ResizeObserver(([entry]) => {
    width = entry.contentRect.width || 1;
    height = entry.contentRect.height || 1;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.scale(scale, scale);
    refresh();
  }).observe(canvas);
})();
