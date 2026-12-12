// Small, double-sided petal meshes. Only the visible petals need a drawing surface.
(() => {
  const layer = document.querySelector(".fragments");
  const viewport = layer.closest(".viewport");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const { sin, cos, PI, min, max, abs } = Math;
  const rows = 22, cols = 20, stride = cols + 1;
  const count = (rows + 1) * stride;
  const resolution = 112;
  const buffer = document.createElement("canvas");
  buffer.width = buffer.height = resolution;
  const raster = buffer.getContext("2d");
  const image = raster.createImageData(resolution, resolution);
  const pixels = new Uint32Array(image.data.buffer);
  const depth = new Float32Array(resolution ** 2);
  const projected = new Float32Array(count * 4);
  const clamp = (x, lo, hi) => min(hi, max(lo, x));

  // Length runs from the narrow attachment to the unbroken, rounded outer rim.
  // Curl one side over the other, twist the base and ripple just the thin lip.
  function petalMesh(seed) {
    const mesh = new Float32Array(count * 7);
    const breadth = .34 + .055 * cos(seed);
    const cup = .195 + .065 * sin(seed);
    const twist = .15 * cos(2 * seed);
    for (let i = 0; i <= rows; i++) {
      const t = PI * i / rows;
      const u = .5 - .5 * cos(t);
      const width = sin(t) * (.09 + .91 * u ** .57);
      for (let j = 0; j <= cols; j++) {
        const v = 2 * j / cols - 1;
        const p = (i * stride + j) * 7;
        const lip = width * v ** 4;
        const ripple = .014 * sin(17 * u + seed + v) + .008 * cos(32 * u - 3 * v);
        mesh[p] = u - .53 + .06 * width * v + lip * ripple;
        mesh[p+1] = breadth * v * width + .09 * sin(t) * sin(seed) + lip * ripple;
        mesh[p+2] = .12 * sin(t + .2) - width * (cup * v*v + twist * v * (u - .55))
          + lip * (.085 * v * cos(seed) + ripple) + .05 * sin(7 * u + seed) * v * width
          + .07 * u**8 * cos(seed);
        // Pale base, fine radial veins, translucent rim and a deeper outer blush.
        const veins = cos(23 * v + 3 * u * v + .45 * sin(8 * u + seed));
        mesh[p+6] = .37 * (1-u) - .12 * u ** 4 + .048 * veins
          + .16 * v ** 10 + .018 * sin(43 * v - 21 * u + seed);
      }
    }
    // Derive a smooth normal from the two tangents at each sample.
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        const p = (i * stride + j) * 7;
        const a = p - (i ? stride * 7 : 0), b = p + (i < rows ? stride * 7 : 0);
        const mid = (clamp(i, 1, rows - 1) * stride + j) * 7;
        const c = mid - (j ? 7 : 0), d = mid + (j < cols ? 7 : 0);
        const x = mesh[b]-mesh[a], y = mesh[b+1]-mesh[a+1], z = mesh[b+2]-mesh[a+2];
        const s = mesh[d]-mesh[c], t = mesh[d+1]-mesh[c+1], w = mesh[d+2]-mesh[c+2];
        const nx = y*w-z*t, ny = z*s-x*w, nz = x*t-y*s;
        const length = Math.hypot(nx, ny, nz) || 1;
        mesh[p+3] = nx / length;
        mesh[p+4] = ny / length;
        mesh[p+5] = nz / length;
      }
    }
    return mesh;
  }

  // A tiny software depth buffer keeps the folded edge in front on either side.
  // Drawing directly into ImageData avoids seams between translucent triangles.
  function triangle(a, b, c, pixels, palette) {
    const m = projected;
    const x = m[a], y = m[a+1], bx = m[b]-x, by = m[b+1]-y;
    const cx = m[c]-x, cy = m[c+1]-y;
    const det = bx*cy - by*cx;
    if (abs(det) < .00001) return;
    const left = max(0, Math.ceil(min(x, m[b], m[c])));
    const right = min(resolution-1, Math.floor(max(x, m[b], m[c])));
    const top = max(0, Math.ceil(min(y, m[b+1], m[c+1])));
    const bottom = min(resolution-1, Math.floor(max(y, m[b+1], m[c+1])));
    const du = cy/det, dv = -by/det;
    for (let row = top; row <= bottom; row++) {
      let u = (left-x)*du - (row-y)*cx/det;
      let v = (left-x)*dv + (row-y)*bx/det;
      for (let col = left; col <= right; col++, u += du, v += dv) {
        const w = 1-u-v;
        if (min(u,v,w) < -.00001) continue;
        const index = row * resolution + col;
        const z = w*m[a+2] + u*m[b+2] + v*m[c+2];
        if (z <= depth[index]) continue;
        depth[index] = z;
        const light = w*m[a+3] + u*m[b+3] + v*m[c+3];
        pixels[index] = palette[clamp(Math.round(light * 255), 0, 255)];
      }
    }
  }

  function render(p, roll, pitch, bank) {
    const {mesh, palette} = p;
    const sx = sin(roll), cx = cos(roll), sy = sin(pitch), cy = cos(pitch);
    const sz = sin(bank), cz = cos(bank), scale = resolution * .79;
    pixels.fill(0);
    depth.fill(-Infinity);
    for (let i = 0; i < count; i++) {
      const k = i*4;
      for (let j = 0; j <= 3; j += 3) {
        const q = i*7 + j;
        const y = mesh[q+1]*cx - mesh[q+2]*sx;
        const z = mesh[q+1]*sx + mesh[q+2]*cx;
        const x = mesh[q]*cy + z*sy;
        const X = x*cz - y*sz, Y = x*sz + y*cz, Z = z*cy - mesh[q]*sy;
        if (!j) {
          projected[k] = resolution/2 + X*scale;
          projected[k+1] = resolution/2 + Y*scale;
          projected[k+2] = Z;
        } else {
          const side = Z < 0 ? -1 : 1;
          const diffuse = side * (-.45*X - .72*Y + .53*Z);
          const gloss = max(0, side * (-.255*X - .41*Y + .875*Z));
          projected[k+3] = .32 + .32*diffuse + .19*gloss**10 + .15*(1-abs(Z))**3
            + mesh[q+3] - (side < 0 ? .065 : 0);
        }
      }
    }
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const a = (i*stride+j)*4, b = a + stride*4;
        triangle(a, b, a+4, pixels, palette);
        triangle(b, b+4, a+4, pixels, palette);
      }
    }
    raster.putImageData(image, 0, 0);
    p.ctx.drawImage(buffer, 0, 0, p.el.width, p.el.height);
  }

  function ramp(dark, mid, light) {
    const bytes = new Uint8ClampedArray(256*4);
    for (let i = 0; i < 256; i++) {
      const t = i/255;
      const from = t < .5 ? dark : mid, to = t < .5 ? mid : light;
      for (let c = 0; c < 3; c++) {
        bytes[i*4+c] = from[c] + (to[c]-from[c]) * (t < .5 ? 2*t : 2*t-1);
      }
      bytes[i*4+3] = 255;
    }
    return new Uint32Array(bytes.buffer);
  }

  const palettes = [
    ramp([76,31,116], [177,108,222], [254,234,255]),
    ramp([56,47,135], [142,151,234], [241,243,255]),
    ramp([124,27,54], [232,99,113], [255,227,217]),
    ramp([126,27,86], [229,115,171], [255,232,241]),
    ramp([121,44,32], [235,135,88], [255,238,205])
  ];
  // Anchors leave pockets of air around the copy and the illustrations.
  const lanes = [
    [.41, .93, .78, .35, .89, .58, .48, .98],
    [.46, .97, .35, .56, .14, .88],
    [.44, .96, .3, .5, .76, .12],
    [.37, .98, .28, .53, .85, .13],
    [.48, .92, .36, .12, .57, .81]
  ];
  const petals = lanes.flatMap((xs, chapter) => xs.map((lane, i) => {
    const seed = i * 2.4 + chapter * 5.3;
    const el = document.createElement("canvas");
    const ctx = el.getContext("2d");
    layer.append(el);
    return {
      el, ctx,
      mesh: petalMesh(seed), palette: palettes[chapter], chapter, lane, seed, i,
      size: .6 + .4 * cos(i * 2.7 + chapter),
      y: (.13 + i*.382 + chapter*.19) % 1, drift: 0, vx: 0, vy: .1,
      phase: seed, spin: .7 * sin(seed), lastPaint: -1, visible: false
    };
  }));

  let width, height, mobile, frame = 0, last = 0, time = 0;
  function resize() {
    width = viewport.clientWidth;
    height = layer.clientHeight;
    mobile = width <= 760;
    const unit = mobile ? min(width*.085, height*.056) : min(width*.044, height*.079, 86);
    for (const p of petals) {
      p.diameter = unit * (.33 + p.size * .92);
      p.el.style.width = p.diameter + "px";
      p.el.width = p.el.height = min(resolution, Math.ceil(p.diameter * devicePixelRatio));
      p.ctx.globalCompositeOperation = "copy";
      p.ctx.imageSmoothingQuality = "medium";
      p.lastPaint = -1;
    }
    requestDraw();
  }

  function draw(now) {
    frame = 0;
    const dt = last ? min((now-last)/1000, .05) : 0;
    last = now;
    const still = motion.matches;
    if (!still) time += dt;
    const scroll = viewport.scrollLeft / width;
    for (const p of petals) {
      const distance = p.chapter - scroll;
      const visible = abs(distance) < 1.35 && (!mobile || p.i < (p.chapter ? 4 : 6));
      if (visible !== p.visible || p.lastPaint < 0) p.el.style.display = visible ? "block" : "none";
      p.visible = visible;
      if (!visible) continue;

      const {size, seed} = p;
      // The broad face brakes the descent. A bank or a half-roll exposes
      // less surface, letting the petal drop before it glides out again.
      const wind = sin(.96*time + p.chapter) + .43*sin(2.07*time + 3*p.y);
      if (!still) {
        p.phase += dt * (1.55 + .52*cos(seed) + .24*wind);
        p.spin += dt * (.15 + 2.65 * max(0, sin(p.phase*.61 + seed))**8);
      }
      const bank = .76 * sin(p.phase) + .23 * cos(p.phase*1.63 + seed);
      const roll = p.spin + .58 * sin(p.phase + .65);
      const pitch = .56 * cos(.74*p.phase + seed);
      const heading = bank + seed + .3*sin(p.phase*.41);
      if (!still) {
        // Project the centre normal onto gravity and the crosswind.
        const nx = cos(heading)*sin(pitch)*cos(roll) + sin(heading)*sin(roll);
        const ny = sin(heading)*sin(pitch)*cos(roll) - cos(heading)*sin(roll);
        const area = abs(ny);
        const drag = (8 + 34*area) / (.7 + .6*size);
        p.vy += (.37 - drag * p.vy * p.vy) * dt;
        const glide = .095 * bank - .13 * nx * ny;
        const air = -.042 + .043*wind + glide;
        p.vx += (air - p.vx - .68*p.drift) * 3.8 * dt;
        p.drift += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > 1.1) {
          p.y = -.1;
          p.drift = .02 + Math.random()*.13;
          p.vx = 0;
          p.phase += Math.random()*PI;
        }
      }
      const lane = mobile ? [.79,.23,.93,.54,.12,.66][p.i] : p.lane;
      const x = (p.chapter + lane + distance * (.08 + size*.16)) * width
        + p.drift * min(height, width);
      const y = p.y * height;
      const half = p.diameter/2;
      if (abs(x - (scroll+.5)*width) > width/2 + half || y < -half || y > height+half) {
        p.el.style.visibility = "hidden";
        continue;
      }
      p.el.style.visibility = "visible";
      p.el.style.transform = "translate3d(" + (x-half) + "px," + (y-half) + "px,0)";
      // Let the mobile hero illustration give way to the heading below it.
      const fade = mobile && !p.chapter ? clamp((.57-p.y)*9, .12, 1) : 1;
      p.el.style.opacity = (.64 + size*.32) * fade;
      if (still || p.lastPaint < 0 || now - p.lastPaint >= 30) {
        render(p, roll, pitch, heading + distance*.6);
        p.lastPaint = now;
      }
    }
    if (!still) requestDraw();
  }

  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  new ResizeObserver(resize).observe(layer);
  viewport.addEventListener("scroll", requestDraw, {passive: true});
  motion.addEventListener("change", requestDraw);
  resize();
})();
