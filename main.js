(() => {
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;
  const PAPER = "#f1eee8", NIGHT = "#0d0d0e";
  const pad2 = (n) => String(n).padStart(2, "0");
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE = "cubic-bezier(.2,.8,.2,1)";
  // closing the viewer steps back in history; don't let the browser jump the scroll position
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  const order = SEQUENCE.flat().filter((id) => PHOTOS[id]);
  const total = order.length;
  const idx = (id) => order.indexOf(id);

  /* ── Text from SITE ─────────────────────────────────────── */
  document.title = `${SITE.name}: ${SITE.series}`;
  document.querySelectorAll("[data-site]").forEach((el) => (el.textContent = SITE[el.dataset.site] ?? ""));
  $("#email").href = `mailto:${SITE.email}`; $("#email").textContent = SITE.email;
  $("#year").textContent = new Date().getFullYear();
  $("#end-count").textContent = `${total} frames`;
  $("#sheet-count").textContent = `${total} frames`;
  $("#intro-count").textContent = `${total} frames · one walk`;

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");

  /* ── Page tone: a wash of the photo you're standing in front of ── */
  let active = null;
  function setTone(id) {
    if (id === active) return;
    active = id;
    const p = PHOTOS[id] || null;
    const night = !!p?.night;
    root.classList.toggle("night", night);
    const bg = night ? NIGHT : p ? mix(PAPER, p.color, 0.18) : PAPER;
    root.style.setProperty("--bg", bg);
    document.querySelector('meta[name="theme-color"]').content = bg;
  }

  /* ── Entrance: split the title into letters, and hold the page until the fonts are in ── */
  let n = 0;
  document.querySelectorAll("[data-split]").forEach((el) => {
    el.textContent = "";
    [...String(SITE[el.dataset.split] ?? "")].forEach((c) => {
      const s = document.createElement("span");
      s.className = "ch"; s.textContent = c === " " ? "\u00a0" : c; s.style.setProperty("--i", n++);
      el.append(s);
    });
  });
  const ready = () => { root.classList.remove("loading"); root.classList.add("ready"); };
  Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 1500))]).then(ready);

  /* ════════════════════════════════════════════════════════
     THE WALK: a title panel, then every photo in one strip (each overlaps
     the one before by a third and dissolves out of it), then a closing panel.
     ════════════════════════════════════════════════════════ */
  const walk = $("#walk"), pin = $("#pin"), track = $("#track");
  const opening = $("#opening"), closing = $("#contact"), rebate = $("#rebate");
  const shots = order.map((id, i) => {
    const p = PHOTOS[id];
    const el = document.createElement("button");
    el.className = "shot" + (i < 2 ? " lead" : "");
    el.dataset.id = id;
    el.style.setProperty("--ph", p.color);
    el.setAttribute("aria-label", `Open photograph ${pad2(i + 1)}: ${p.alt}`);
    const img = document.createElement("img");
    img.alt = ""; img.decoding = "async";
    img.loading = i < 4 ? "eager" : "lazy";
    img.srcset = `photos/medium/${id}.jpg 1200w, photos/full/${id}.jpg 2000w`;
    img.sizes = "70vh";
    img.src = `photos/medium/${id}.jpg`;
    const show = () => img.classList.add("in");
    img.addEventListener("load", show);
    if (img.complete) show();
    el.append(img);
    const cap = document.createElement("div");
    cap.className = "cap label";
    cap.innerHTML = "<b></b>";
    cap.children[0].textContent = pad2(i + 1);
    track.insertBefore(cap, closing);
    track.insertBefore(el, cap);
    const s = { id, el, img, cap, x: 0, w: 0, inL: 0, inR: 0 };
    el.addEventListener("click", (e) => openViewer(id, true, shotSource(s), "walk", e.detail === 0));   // 0: Enter or space, not a click
    return s;
  });

  // a feathered edge with an eased falloff, so the dissolve has no visible seam
  const feather = (L, R) => {
    const stops = (len, from) => [[0, 0], [0.2, 0.06], [0.4, 0.22], [0.6, 0.55], [0.8, 0.86], [1, 1]]
      .map(([f, a]) => `rgba(0,0,0,${a}) ${from(f * len)}`);
    const left = L ? stops(L, (d) => `${d}px`) : ["#000 0px"];
    const right = R ? stops(R, (d) => `calc(100% - ${d}px)`).reverse() : ["#000 100%"];
    return `linear-gradient(to right, ${left.join(", ")}, ${right.join(", ")})`;
  };

  let W = 0, stripW = 0, pos = 0, ow = { x: 0, w: 0 }, cw = { x: 0, w: 0 }, BAND = { top: 0, H: 0 };
  const ticks = shots.map((s, i) => {
    const t = document.createElement("button");
    t.className = "tick";
    t.setAttribute("aria-label", `Go to photograph ${pad2(i + 1)}`);
    t.addEventListener("click", () => goTo(i, true));
    rebate.append(t);
    return t;
  });
  function layout() {
    W = pin.clientWidth;
    const vh = pin.clientHeight, small = W < 720;
    const H = vh * (small ? 0.52 : 0.64), top = vh * (small ? 0.24 : 0.15);
    BAND = { top, H };
    const edge = small ? 20 : Math.max(28, W * 0.045);
    let x = edge;
    ow = { x, w: small ? W - edge * 2 : Math.min(W * 0.44, 820) };
    Object.assign(opening.style, { left: ow.x + "px", top: top + "px", width: ow.w + "px", height: H + "px" });
    x += ow.w + (small ? W * 0.12 : W * 0.04);
    shots.forEach((s, i) => {
      const p = PHOTOS[s.id];
      s.w = H * (p.w / p.h);
      if (i > 0) { s.inL = Math.min(s.w, shots[i - 1].w) * 0.4; x -= s.inL; }    // overlap the frame before
      else s.inL = s.w * 0.22;                                                     // the first emerges from the page
      s.inR = i === shots.length - 1 ? s.w * 0.24 : 0;                             // the last fades into the night
      s.x = x;
      s.el.style.webkitMaskImage = s.el.style.maskImage = feather(s.inL, s.inR);
      Object.assign(s.el.style, { left: x + "px", top: top + "px", width: s.w + "px", height: H + "px", zIndex: i + 1 });
      x += s.w;
    });
    shots.forEach((s, i) => {
      const from = s.x + s.inL, to = i < shots.length - 1 ? shots[i + 1].x : s.x + s.w - s.inR;
      Object.assign(s.cap.style, { left: from + 6 + "px", width: Math.max(0, to - from - 12) + "px", top: top + H + 14 + "px" });
      s.capC = (from + to) / 2;
    });
    cw = { x: x + (small ? W * 0.1 : W * 0.05), w: small ? W - edge * 2 : Math.min(W * 0.38, 620) };
    Object.assign(closing.style, { left: cw.x + "px", top: top + "px", width: cw.w + "px", height: H + "px" });
    stripW = cw.x + cw.w + edge;
    walk.style.height = Math.max(stripW - W, 0) + innerHeight + "px";
    ticks.forEach((t, i) => (t.style.left = (posFor(i) / Math.max(1, stripW - W)) * 100 + "%"));
  }

  const span = () => Math.max(1, walk.offsetHeight - innerHeight);
  const maxPos = () => Math.max(1, stripW - W);
  const posFor = (i) => clamp(shots[i].x + shots[i].inL + (shots[i].w - shots[i].inL - shots[i].inR) / 2 - W / 2, 0, maxPos());
  const scrollForPos = (p) => walk.offsetTop + (p / maxPos()) * span();
  function goTo(i, smooth) {
    window.scrollTo({ top: scrollForPos(posFor(clamp(i, 0, total - 1))), behavior: smooth && !reduce ? "smooth" : "instant" });
  }
  const goEnd = (smooth) => window.scrollTo({ top: walk.offsetTop + span(), behavior: smooth && !reduce ? "smooth" : "instant" });
  addEventListener("resize", () => { layout(); dirty = true; });
  layout();

  /* ════════════════════════════════════════════════════════
     THE CURVE: the strip is drawn as one continuous surface wrapped round you,
     like the inside of a panorama rotunda. Everything is laid out flat (above);
     this maps each point of that layout onto the curve.
     Without WebGL, or with reduced motion, the strip simply slides flat.
     ════════════════════════════════════════════════════════ */
  const canvas = document.createElement("canvas");
  canvas.className = "curve"; canvas.setAttribute("aria-hidden", "true");
  pin.prepend(canvas);
  let gl = null;
  if (!reduce) { try { gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" }); } catch (_) {} }
  // how many photos can be drawn at once: enough for a wide screen full of narrow photos
  const SLOTS = gl ? Math.min(12, gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)) : 6;
  const F = () => W * (W < 720 ? 0.95 : 0.85);              // focal length: smaller = stronger curve
  const band = () => BAND;
  const theta = (u) => (u - pos - W / 2) / F();              // where on the curve a layout x sits
  const proj = (u) => W / 2 + F() * Math.tan(clamp(theta(u), -1.35, 1.35));
  const projY = (y, th) => { const b = band(), cy = b.top + b.H / 2; return cy + (y - cy) / Math.cos(th); };
  function projRect(x0, x1) {
    const b = band(), th = theta((x0 + x1) / 2), o = pin.getBoundingClientRect();
    const l = proj(x0), r = proj(x1), t = projY(b.top, th), btm = projY(b.top + b.H, th);
    return new DOMRect(o.left + l, o.top + t, r - l, btm - t);
  }

  let useCurve = false, prog = null, U = {}, dpr = 1, dirty = true, hoverIdx = -1, dummy = null;
  if (gl) {
    try {
      const vs = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }";
      const fs = `
        precision highp float;
        uniform vec2 uRes; uniform int uCount; uniform float uDpr, uPos, uF, uCy, uTop, uH;
        uniform vec4 uRect[${SLOTS}]; uniform vec2 uIn[${SLOTS}], uNext[${SLOTS}]; uniform vec2 uBias[${SLOTS}]; uniform float uIdx[${SLOTS}], uFade[${SLOTS}], uOn[${SLOTS}], uHover[${SLOTS}];
        uniform vec3 uCol[${SLOTS}];
        ${Array.from({ length: SLOTS }, (_, k) => `uniform sampler2D uT${k};`).join("\n")}
        vec4 tex(int k, vec2 uv){
          ${Array.from({ length: SLOTS }, (_, k) => `if (k == ${k}) return texture2D(uT${k}, uv);`).join("\n          ")}
          return vec4(0.);
        }
        float ease(float t){ return pow(smoothstep(0., 1., clamp(t, 0., 1.)), 1.4); }
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
        float fbm(vec2 p){ return .55 * vnoise(p) + .3 * vnoise(p * 2.1 + 7.3) + .15 * vnoise(p * 4.3 + 1.7); }
        // a few taps across, so the two photos soften only where they meet
        vec3 soft(int k, vec2 uv, vec2 r){
          if (r.x < 1e-5) return tex(k, uv).rgb;
          return (tex(k, uv).rgb * 2. + tex(k, uv + vec2(r.x, 0.)).rgb + tex(k, uv - vec2(r.x, 0.)).rgb
                  + tex(k, uv + vec2(0., r.y)).rgb + tex(k, uv - vec2(0., r.y)).rgb) / 6.;
        }
        // how much of a photo shows, d pixels into an overlap L wide. n is the noise that shapes its edge, bias says which photo is in front.
        // the noise fades out towards both ends, so the overlap always starts at nothing and ends whole, with no straight line.
        float blend(float d, float L, float n, float bias){
          float Fw = min(L * .9, max(30., L * .45)), t = clamp(d / L, 0., 1.);
          float aN = smoothstep(.12, .88, t + sqrt(max(0., sin(3.14159 * t))) * n * .8);
          float aF = smoothstep(0., Fw, d + n * Fw * 1.3 * smoothstep(0., .6, d / Fw));
          float aB = smoothstep(L - Fw, L, d + n * Fw * 1.3 * smoothstep(0., .6, (L - d) / Fw));
          return bias > 0. ? mix(aN, aF, bias) : mix(aN, aB, -bias);
        }
        void main(){
          vec2 px = gl_FragCoord.xy / uDpr;
          float sx = px.x, sy = uRes.y - px.y;
          float th = atan((sx - uRes.x * .5) / uF);
          float u = uPos + uRes.x * .5 + uF * th;
          float y = uCy + (sy - uCy) * cos(th);
          float aa = 1.2 / uDpr;
          vec4 o = vec4(0.);
          for (int k = 0; k < ${SLOTS}; k++) {
            if (k >= uCount) break;                                  // only the photos actually on screen
            vec4 r = uRect[k];
            float lx = u - r.x, ly = y - uTop;
            if (lx < 0. || lx > r.z || ly < -aa || ly > uH + aa) continue;
            // the photo nearer the middle of the screen wins the overlap, so the one in front of you is always whole.
            // in front: it shows from its very edge, feathered over a soft, irregular band.
            // behind: it waits until the photo in front ends, then appears over the same kind of band.
            // the edge shapes are only worked out where two photos actually meet
            vec2 np = vec2(u, y) / uH * 1.7;
            float aIn = 1., aOut = 0.;
            bool inZ = uIn[k].x > 0. && lx < uIn[k].x;
            if (inZ) aIn = blend(lx, uIn[k].x, fbm(np + uIdx[k] * 13.1) - .5, uBias[k].x);               // each edge keeps its own shape
            float lxn = u - uNext[k].x;
            bool outZ = uNext[k].y > 0. && lxn > 0.;
            if (outZ) {
              aOut = blend(lxn, uNext[k].y, fbm(np + (uIdx[k] + 1.) * 13.1) - .5, uBias[k].y);
              if (aOut > .998) continue;                             // the next photo covers this point completely
            }
            vec2 uv = vec2(lx / r.z, ly / uH);                       // the whole photo, never zoomed or cropped
            // soften only the thin band right where the two photos meet; the rest of each stays sharp
            float edge = max(inZ ? 1. - abs(2. * aIn - 1.) : 0., outZ ? 1. - abs(2. * aOut - 1.) : 0.);
            vec2 br = edge * edge * 3. / vec2(r.z, uH);
            vec3 c = mix(uCol[k], soft(k, uv, br), uFade[k]);
            float a = aIn;
            if (uIn[k].y > 0.) a *= ease((r.z - lx) / uIn[k].y);
            a *= smoothstep(-aa, aa, ly) * smoothstep(-aa, aa, uH - ly);
            c *= 1. + .04 * uHover[k];
            a *= mix(.55, 1., uFade[k]);
            o = vec4(c * a, a) + o * (1. - a);
          }
          o.rgb *= mix(1., .9, smoothstep(.12, .5, abs(th)));   // the wall turns away from the light at the sides
          gl_FragColor = o;
        }`;
      const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      ["uRes", "uCount", "uDpr", "uPos", "uF", "uCy", "uTop", "uH"].forEach((k) => (U[k] = gl.getUniformLocation(prog, k)));
      ["uRect", "uIn", "uNext", "uBias", "uIdx", "uFade", "uOn", "uHover", "uCol"].forEach((k) => (U[k] = gl.getUniformLocation(prog, k + "[0]")));
      for (let k = 0; k < SLOTS; k++) gl.uniform1i(gl.getUniformLocation(prog, "uT" + k), k);
      dummy = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, dummy);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      useCurve = true;
    } catch (err) { console.warn("Curved walk unavailable, using the flat one", err); useCurve = false; }
  }
  document.body.classList.toggle("curved", useCurve);

  // how close a photo is to the middle of the screen (1 = right in front of you)
  const cen = (s) => 1 - Math.min(Math.abs(s.x + s.w / 2 - pos - W / 2) / (W * 0.55), 1);
  // how strongly photo i claims the overlap with the one before it (+ wins, - gives way)
  const edgeBias = (i) => clamp((cen(shots[i]) - (i > 0 ? cen(shots[i - 1]) : 0)) * 1.3, -1, 1);

  // textures load one at a time, nearest first, decoded in the background so scrolling never stalls
  let loading = false;
  function loadNext() {
    if (loading || !useCurve) return;
    const mid = pos + W / 2;
    // only photos within a few screens of you; the rest load as you approach them
    const s = shots.filter((x) => x.tex === undefined && Math.abs(x.x + x.w / 2 - mid) < W * 3)
      .sort((a, b) => Math.abs(a.x - mid) - Math.abs(b.x - mid))[0];
    if (!s) return;
    loading = true; s.tex = null;
    const url = `photos/medium/${s.id}.jpg`;
    const decode = window.createImageBitmap
      ? fetch(url).then((r) => r.blob()).then((b) => createImageBitmap(b))
      : new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
    decode.then((img) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((p) => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      img.close?.();
      s.tex = t; s.loadedAt = performance.now(); dirty = true;
    }).catch(() => { s.tex = undefined; })
      .finally(() => { loading = false; setTimeout(loadNext, 30); });
  }
  const rgb = (h) => hex(h).map((v) => v / 255);

  function sizeCanvas() {
    if (!useCurve) return;
    // photos are softer than a phone screen's full detail, so phones render a little below it
    dpr = Math.min(devicePixelRatio || 1, W < 720 ? 1.5 : 2);
    canvas.width = Math.round(pin.clientWidth * dpr); canvas.height = Math.round(pin.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height); dirty = true;
  }
  addEventListener("resize", sizeCanvas);
  sizeCanvas();

  function drawCurve(now) {
    const b = band(), f = F();
    const uL = pos + W / 2 + f * Math.atan(-W / 2 / f) - 4, uR = pos + W / 2 + f * Math.atan(W / 2 / f) + 4;
    const vis = shots.filter((s) => s.x < uR && s.x + s.w > uL).slice(0, SLOTS);
    loadNext();
    // free photos far behind or ahead, so phones don't run short of graphics memory
    shots.forEach((s) => {
      if (s.tex && Math.abs(s.x + s.w / 2 - (pos + W / 2)) > W * 5) { gl.deleteTexture(s.tex); s.tex = undefined; }
    });
    const rect = new Float32Array(SLOTS * 4), inn = new Float32Array(SLOTS * 2), nxt = new Float32Array(SLOTS * 2), bias = new Float32Array(SLOTS * 2), idxs = new Float32Array(SLOTS),
      fade = new Float32Array(SLOTS), on = new Float32Array(SLOTS), hov = new Float32Array(SLOTS), col = new Float32Array(SLOTS * 3);
    let fading = false;
    vis.forEach((s, k) => {
      rect.set([s.x, b.top, s.w, b.H], k * 4); inn.set([s.inL, s.inR], k * 2);
      const ns = shots[shots.indexOf(s) + 1];
      nxt.set(ns ? [ns.x, ns.inL] : [0, 0], k * 2);
      const si = shots.indexOf(s);
      idxs[k] = si;
      bias.set([edgeBias(si), si + 1 < shots.length ? edgeBias(si + 1) : 0], k * 2);
      fade[k] = s.tex ? clamp((now - s.loadedAt) / 900, 0, 1) : 0;
      if (s.tex && fade[k] < 1) fading = true;
      on[k] = 1; hov[k] = shots.indexOf(s) === hoverIdx ? 1 : 0;
      col.set(rgb(PHOTOS[s.id].color), k * 3);
      gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, s.tex || dummy);
    });
    for (let k = vis.length; k < SLOTS; k++) { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, dummy); }
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.uRes, W, pin.clientHeight); gl.uniform1i(U.uCount, vis.length); gl.uniform1f(U.uDpr, dpr); gl.uniform1f(U.uPos, pos); gl.uniform1f(U.uF, f);
    gl.uniform1f(U.uCy, b.top + b.H / 2); gl.uniform1f(U.uTop, b.top); gl.uniform1f(U.uH, b.H);
    gl.uniform4fv(U.uRect, rect); gl.uniform2fv(U.uIn, inn); gl.uniform2fv(U.uNext, nxt); gl.uniform2fv(U.uBias, bias); gl.uniform1fv(U.uIdx, idxs);
    gl.uniform1fv(U.uFade, fade); gl.uniform1fv(U.uOn, on); gl.uniform1fv(U.uHover, hov); gl.uniform3fv(U.uCol, col);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return fading;
  }

  // the click targets, captions and panels follow the curve but stay flat, so the text is always straight
  function placeOnCurve() {
    const b = band();
    shots.forEach((s, i) => {
      const nx = shots[i + 1];
      const x0 = s.x + s.inL * 0.5, x1 = nx ? nx.x + nx.inL * 0.5 : s.x + s.w - s.inR * 0.5;
      const th = theta((x0 + x1) / 2), off = Math.abs(th) > 1.2;
      s.el.style.visibility = s.cap.style.visibility = off ? "hidden" : "";
      if (off) return;
      const l = proj(x0), r = proj(x1), t = projY(b.top, th);
      Object.assign(s.el.style, { left: l + "px", width: r - l + "px", top: t + "px", height: projY(b.top + b.H, th) - t + "px", transform: "none" });
      const cl = proj(s.x + s.inL + 6), cr = proj(nx ? nx.x - 6 : s.x + s.w - s.inR - 6);
      Object.assign(s.cap.style, { left: cl + "px", width: Math.max(0, cr - cl) + "px", top: projY(b.top + b.H, theta(s.capC)) + 14 + "px", transform: "none" });
    });
    [[opening, ow], [closing, cw]].forEach(([el, box]) => {
      const c = box.x + box.w / 2, th = theta(c);
      el.style.visibility = Math.abs(th) > 1.2 ? "hidden" : "";
      el.style.transform = `translate3d(${(proj(c) - c).toFixed(1)}px, 0, 0)`;
    });
  }
  shots.forEach((s, i) => {
    s.el.addEventListener("pointerenter", () => { hoverIdx = i; dirty = true; });
    s.el.addEventListener("pointerleave", () => { if (hoverIdx === i) { hoverIdx = -1; dirty = true; } });
  });
  const shotSource = (s) => useCurve
    ? { currentSrc: `photos/medium/${s.id}.jpg`, getBoundingClientRect: () => projRect(s.x, s.x + s.w) }
    : { currentSrc: s.img.currentSrc || s.img.src, getBoundingClientRect: () => s.el.getBoundingClientRect() };
  if (useCurve) shots.forEach((s) => { s.img.removeAttribute("srcset"); s.img.removeAttribute("src"); });   // the curve loads its own copies

  // where you are: the opening, a photo, or the closing panel, whichever is nearest the middle of the screen
  function apply(p) {
    const moved = p !== pos;
    pos = p;
    const mid = pos + W / 2;
    let near = "open", best = Math.abs(ow.x + ow.w / 2 - mid), frame = 0, bestShot = Infinity;
    shots.forEach((s, i) => {
      const d = s.x + s.inL + (s.w - s.inL - s.inR) / 2 - mid;
      if (Math.abs(d) < bestShot) { bestShot = Math.abs(d); frame = i; }
      if (Math.abs(d) < best) { best = Math.abs(d); near = i; }
    });
    if (Math.abs(cw.x + cw.w / 2 - mid) < best) near = "close";
    if (pos < W * 0.3) near = "open";            // the title screen stays on plain paper
    if (useCurve) { if (moved || dirty) placeOnCurve(); }
    else track.style.transform = `translate3d(${-pos}px, 0, 0)`;
    if (moved) dirty = true;
    return { near, frame };
  }
  let shown = -1, current = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    if (document.body.classList.contains("sheet-view")) return;
    const prog = clamp(-walk.getBoundingClientRect().top / span(), 0, 1);
    const want = prog * maxPos();
    let next = reduce ? want : pos + (want - pos) * 0.09;
    if (Math.abs(want - next) < 0.05) next = want;
    const { near, frame } = apply(next);
    if (useCurve && dirty) dirty = drawCurve(now || performance.now());
    current = pos < posFor(0) / 2 ? -1 : frame;    // still on the title: the next photo is the first one
    $("#walk-progress").style.width = prog * 100 + "%";
    if (frame !== shown) {
      shown = frame;
      $("#walk-num").textContent = `${pad2(frame + 1)} / ${pad2(total)}`;
      ticks.forEach((t, i) => t.classList.toggle("on", i === frame));
    }
    setTone(near === "open" ? "__intro" : near === "close" ? order[total - 1] : order[near]);
  }
  requestAnimationFrame(tick);

  addEventListener("keydown", (e) => {
    if (!$("#viewer").hidden || document.body.classList.contains("sheet-view")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); current >= total - 1 ? goEnd(true) : goTo(current + 1, true); }
    if (e.key === "ArrowLeft") { e.preventDefault(); goTo(current - 1, true); }
  });
  $("#again").addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduce ? "instant" : "smooth" }));
  $("#contact-link").addEventListener("click", (e) => {
    e.preventDefault();
    if (document.body.classList.contains("sheet-view")) setView("walk");
    goEnd(!document.body.classList.contains("sheet-view"));
  });

  /* ── Contact sheet ──────────────────────────────────────── */
  order.forEach((id, i) => {
    const p = PHOTOS[id];
    const li = document.createElement("li"), fig = document.createElement("figure");
    const btn = document.createElement("button");
    btn.className = "frame"; btn.dataset.id = id;
    btn.style.setProperty("--ph", p.color);
    btn.setAttribute("aria-label", `Open photograph ${pad2(i + 1)}: ${p.alt}`);
    const img = document.createElement("img");
    img.src = `photos/thumb/${id}.jpg`; img.alt = ""; img.loading = "lazy"; img.width = p.w; img.height = p.h;
    btn.append(img);
    btn.addEventListener("click", (e) => openViewer(id, true, img, "sheet", e.detail === 0));
    const cap = document.createElement("figcaption");
    cap.className = "label";
    cap.innerHTML = "<b></b>";
    cap.children[0].textContent = pad2(i + 1);
    fig.append(btn, cap); li.append(fig); $("#sheet-grid").append(li);
  });

  /* ── Views ──────────────────────────────────────────────── */
  function setView(v) {
    const sheet = v === "sheet";
    document.body.classList.toggle("sheet-view", sheet);
    $("#sheet").hidden = !sheet;
    document.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === v));
    if (sheet) setTone("__sheet");
    window.scrollTo({ top: 0, behavior: "instant" });
    if (!sheet) layout();
  }
  document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
  $("#home").addEventListener("click", (e) => { e.preventDefault(); setView("walk"); });

  /* ════════════════════════════════════════════════════════
     VIEWER: the photo grows out of whatever you clicked
     ════════════════════════════════════════════════════════ */
  const viewer = $("#viewer"), vImg = $("#v-img"), vBack = $("#v-back");
  let showing = null, openedId = null, origin = null, source = null, openedHere = false, lastFocus = null, byKeyboard = false, isClosing = false;

  function showInViewer(id, from) {
    const p = PHOTOS[id];
    showing = id;
    vImg.width = p.w; vImg.height = p.h;
    vImg.src = from?.currentSrc || `photos/medium/${id}.jpg`;
    const full = new Image();
    full.onload = () => { if (showing === id) vImg.src = full.src; };
    full.src = `photos/full/${id}.jpg`;
    vImg.alt = p.alt;
    viewer.style.setProperty("--vbg", p.night ? NIGHT : mix(PAPER, p.color, 0.28));
    viewer.style.setProperty("--vink", p.night ? "#ebe8e1" : "#1b1a18");
    $("#v-num").textContent = `${pad2(idx(id) + 1)} / ${pad2(total)}`;
    $("#v-meta").textContent = "";
    [1, -1].forEach((d) => { new Image().src = `photos/full/${order[(idx(id) + d + total) % total]}.jpg`; });
  }
  // an animation that is cut short (closing a photo while it is still opening) is not an error
  const after = (anim, fn) => anim.finished.then(fn, () => {});
  function flip(fromRect, toRect, reverse) {
    const t = `translate(${fromRect.left - toRect.left}px, ${fromRect.top - toRect.top}px) scale(${fromRect.width / toRect.width}, ${fromRect.height / toRect.height})`;
    const frames = [{ transform: t }, { transform: "none" }];
    return vImg.animate(reverse ? frames.reverse() : frames, { duration: reverse ? 520 : 700, easing: EASE, fill: "both" });
  }
  // closing puts focus back on the photo, so people using a keyboard or a screen reader keep their place.
  // after a click that focus stays invisible; otherwise Esc makes the browser draw a box around the photo.
  function focusBack(el) {
    el.classList.toggle("quiet", !byKeyboard);
    el.focus({ preventScroll: true });
    el.addEventListener("blur", function left() {
      if (document.activeElement === el) return;   // only the window lost focus, not the photo
      el.classList.remove("quiet"); el.removeEventListener("blur", left);
    });
  }
  function openViewer(id, push, from, how, keyboard) {
    if (!PHOTOS[id]) return;
    byKeyboard = !!keyboard;
    if (viewer.hidden) lastFocus = document.activeElement;
    source = from || null; origin = how || "walk"; openedId = id;
    showInViewer(id, from);
    viewer.hidden = false;
    document.body.style.overflow = "hidden";
    if (push) { history.pushState({ v: id }, "", `#${id}`); openedHere = true; }
    if (!reduce && from) {
      const a = from.getBoundingClientRect(), b = vImg.getBoundingClientRect();
      if (a.width && b.width) {
        after(flip(a, b, false), (an) => an.cancel());
        vBack.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out" });
        $(".v-bar").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 300, fill: "backwards" });
      }
    }
    $("#v-close").focus({ preventScroll: true });
  }
  function step(d) {
    const id = order[(idx(showing) + d + total) % total];
    showInViewer(id);
    if (!reduce) vImg.animate([{ opacity: 0, transform: `translateX(${d * 24}px)` }, { opacity: 1, transform: "none" }], { duration: 380, easing: EASE });
    history.replaceState(history.state, "", `#${id}`);
  }
  function finishClose() {
    isClosing = false;
    viewer.hidden = true;
    vImg.getAnimations().forEach((a) => a.cancel());
    vBack.getAnimations().forEach((a) => a.cancel());
    document.body.style.overflow = "";
  }
  function closeViewer(fromHistory) {
    if (viewer.hidden || isClosing) return;   // closing also steps back in history; don't run it twice
    isClosing = true;
    if (!fromHistory) {
      if (openedHere) history.back();
      else history.replaceState(null, "", location.pathname + location.search);
    }
    openedHere = false;
    // fly back to where this photo lives: its place in the walk, or its thumbnail on the contact sheet
    let target = null, focusAfter = lastFocus;
    const i = idx(showing);
    if (origin === "sheet") {
      const b = document.querySelector(`#sheet-grid .frame[data-id="${showing}"]`);
      target = b?.querySelector("img"); focusAfter = b;
    } else if (!document.body.classList.contains("sheet-view")) {
      goTo(i, false);
      apply(posFor(i));
      target = shotSource(shots[i]); focusAfter = shots[i].el;
    }
    const r = target?.getBoundingClientRect();
    const fadeBack = () => vBack.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: "ease-in", fill: "forwards" });
    if (!reduce && r && r.width && r.bottom > 0 && r.top < innerHeight) {
      fadeBack();
      after($(".v-bar").animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }), (a) => a.cancel());
      after(flip(r, vImg.getBoundingClientRect(), true), finishClose);
    } else if (!reduce) {
      fadeBack();
      after(vImg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }), finishClose);
    } else finishClose();
    if (focusAfter) focusBack(focusAfter);
  }
  $("#v-prev").addEventListener("click", () => step(-1));
  $("#v-next").addEventListener("click", () => step(1));
  $("#v-close").addEventListener("click", () => closeViewer(false));
  addEventListener("keydown", (e) => {
    if (viewer.hidden) return;
    if (e.key === "Escape") closeViewer(false);
    if (e.key === "ArrowRight") step(1);
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "Tab") {
      const f = [$("#v-prev"), $("#v-next"), $("#v-close")];
      const k = f.indexOf(document.activeElement);
      e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
  let sx = null;
  viewer.addEventListener("touchstart", (e) => (sx = e.touches[0].clientX), { passive: true });
  viewer.addEventListener("touchend", (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    sx = null;
  });

  // every photo has its own link, e.g. site.com/#reeds
  addEventListener("popstate", () => {
    const id = location.hash.slice(1);
    if (PHOTOS[id]) { openedHere = false; goTo(idx(id), false); openViewer(id, false, null, "walk"); }
    else closeViewer(true);
  });
  const start = location.hash.slice(1);
  if (PHOTOS[start]) requestAnimationFrame(() => { goTo(idx(start), false); openViewer(start, false, null, "walk"); });
})();
