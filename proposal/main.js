// Hero: wave field from sketch.js, glass bubble from Slow light.html.
const SPEED = 1.2;
const REACH = 0.68;
const SPACING = 0.15;
const GRAIN = 0.08;
const WAVE_SLOW = 0.4;
const STEP = 2500;

const c = document.getElementById('c');
const titles = document.getElementById('titles');
const corners = document.getElementById('corners');
const scroll = document.getElementById('scroll');
const gl = c.getContext('webgl', { antialias: false, alpha: false });

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const waveVert = `
attribute vec2 a;
varying vec2 uv;
void main() {
  uv = a * 0.5 + 0.5;
  gl_Position = vec4(a, 0.0, 1.0);
}`;

const waveFrag = `
precision highp float;
varying vec2 uv;
uniform float t, speed, reach, spacing, grain;

vec3 hex(float r, float g, float b) { return vec3(r, g, b) / 255.0; }

vec3 palette(float v) {
  vec3 col = hex(35., 34., 48.);
  col = mix(col, hex(45., 40., 110.), smoothstep(0.03, 0.17, v));
  col = mix(col, hex(58., 70., 255.), smoothstep(0.17, 0.31, v));
  col = mix(col, hex(38., 56., 44.), smoothstep(0.34, 0.43, v));
  col = mix(col, hex(120., 235., 185.), smoothstep(0.47, 0.62, v));
  col = mix(col, hex(255., 229., 138.), smoothstep(0.62, 0.71, v));
  col = mix(col, hex(255., 106., 61.), smoothstep(0.71, 0.80, v));
  col = mix(col, hex(255., 50., 66.), smoothstep(0.80, 0.90, v));
  return col;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  float x = uv.x;
  float y = 1.0 - uv.y;
  float w = -0.045 * cos((x - 0.35) * 10.1 + 0.5 * sin(t * 0.5))
            + 0.014 * sin(x * 21.0 - t * 0.9);
  float yy = y - w;
  float band = 0.5 + 0.5 * cos(yy / spacing * 6.28318 - t * speed * 2.0);
  float fall = pow(clamp(1.0 - yy / reach, 0.0, 1.0), 0.85);
  float side = exp(-pow((x - 0.5) / 0.46, 6.0));
  float v = band * fall * side * 1.15;
  vec3 col = palette(v) + (hash(gl_FragCoord.xy) - 0.5) * grain * (0.4 + v * 2.0);
  vec3 bg = hex(32., 31., 41.);
  vec3 lo = 2.0 * bg * col;
  vec3 hi = 1.0 - 2.0 * (1.0 - bg) * (1.0 - col);
  vec3 lit = step(vec3(0.5), col);
  col = lo * (1.0 - lit) + hi * lit;
  gl_FragColor = vec4(col, 1.0);
}`;

const bubbleVert = `
attribute vec2 a;
void main() {
  gl_Position = vec4(a, 0.0, 1.0);
}`;

const bubbleFrag = `
precision highp float;
uniform vec2 res, pos, vel;
uniform float t, R;
uniform sampler2D waves, art;

vec3 field(vec2 p) {
  return texture2D(waves, p / res).rgb;
}

vec3 scene(vec2 p) {
  vec4 a = texture2D(art, p / res);
  return mix(field(p), a.rgb, a.a);
}

float touch(vec2 u) {
  float m = 0.0;
  for (int i = 0; i < 4; i++) {
    float k = 0.72 + float(i) * 0.16;
    for (int j = -2; j <= 2; j++) {
      float o = float(j) * 0.09;
      vec2 v = u * cos(o) + vec2(-u.y, u.x) * sin(o);
      m += texture2D(art, (pos + v * R * k) / res).a;
    }
  }
  return m / 20.0;
}

void main() {
  vec2 p = gl_FragCoord.xy;
  vec2 d = p - pos;
  float sp = length(vel);
  vec2 dir = sp > 0.001 ? vel / sp : vec2(0.0, 1.0);
  float s = min(sp / (R * 3.0), 0.14);
  vec2 q = vec2(
    dot(d, dir) / (1.0 + s),
    dot(d, vec2(-dir.y, dir.x)) * (1.0 + s * 0.7)
  );
  float a = atan(q.y, q.x);
  float wob = 1.0 + 0.018 * sin(a * 2.0 + t * 0.7) + 0.012 * sin(a * 3.0 - t * 0.5);
  float mtouch = touch(d / max(length(d), 0.001));
  wob += mtouch * (0.13 + 0.05 * sin(a * 7.0 + t * 1.6));
  vec2 n = d * (length(q) / max(length(d), 0.001)) / (R * wob);
  float r = length(n);

  vec3 col = scene(p);
  col *= 1.0 - 0.28 * exp(-pow(length(d + vec2(0.0, R * 0.12)) / R - 1.0, 2.0) * 18.0) * step(1.0, r);

  float r2 = min(r * r, 1.2);
  float bend = 0.42 * r2 * r2;
  float disp = 0.09 * smoothstep(0.55, 1.0, r);
  vec2 v = n * R * wob;
  vec3 glass = vec3(
    scene(pos + v * (1.0 - bend + disp)).r,
    scene(pos + v * (1.0 - bend)).g,
    scene(pos + v * (1.0 - bend - disp)).b
  );
  vec3 film = 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + a / 6.28318 * 2.0 + r * 3.0 + t * 0.04));
  glass = mix(glass, film, 0.55 * smoothstep(0.82, 1.0, r));
  glass += 0.28 * pow(max(0.0, 1.0 - length(n - vec2(-0.4, 0.55)) * 1.7), 2.0);
  float edge = 1.5 / R;
  gl_FragColor = vec4(mix(col, glass, smoothstep(1.0 + edge, 1.0 - edge, r)), 1.0);
}`;

function compile(type, src) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

function program(vs, fs) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(prog, 0, 'a');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog));
  }
  return prog;
}

if (!gl) {
  titles.classList.add('is-on');
  corners.classList.add('is-on');
  scroll.classList.add('is-on');
} else {
  const waveProg = program(waveVert, waveFrag);
  const bubbleProg = program(bubbleVert, bubbleFrag);
  const wU = {};
  const bU = {};
  ['t', 'speed', 'reach', 'spacing', 'grain'].forEach((k) => {
    wU[k] = gl.getUniformLocation(waveProg, k);
  });
  ['res', 'pos', 'vel', 't', 'R', 'waves', 'art'].forEach((k) => {
    bU[k] = gl.getUniformLocation(bubbleProg, k);
  });

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.disable(gl.DEPTH_TEST);

  const waveTex = gl.createTexture();
  const artTex = gl.createTexture();
  const fbo = gl.createFramebuffer();

  function texParams(tex) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  texParams(waveTex);
  texParams(artTex);

  const art = document.createElement('canvas');
  const g = art.getContext('2d');

  const WAVE_COLORS = [
    [58, 70, 255],
    [120, 235, 185],
    [255, 229, 138],
    [255, 106, 61],
    [255, 50, 66],
  ];

  function drawLabel(el, alpha, opts = {}) {
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    if (box.width < 1 || box.height < 1 || alpha < 0.004) return;
    const fontSize = parseFloat(style.fontSize);
    const lh = parseFloat(style.lineHeight);
    g.font = `${style.fontStyle} ${style.fontWeight} ${fontSize * d}px ${style.fontFamily}`;
    g.fillStyle = opts.color || style.color;
    g.globalAlpha = alpha;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    if ('letterSpacing' in g) {
      g.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
    }
    if (opts.shadow === false) {
      g.shadowColor = 'transparent';
      g.shadowBlur = 0;
      g.shadowOffsetY = 0;
    } else {
      g.shadowColor = 'rgba(8, 6, 16, 0.55)';
      g.shadowBlur = 14 * d;
      g.shadowOffsetY = d;
    }

    const cx = (box.left + box.width / 2) * d;
    const top = opts.top == null ? box.top : opts.top;
    let ly = top * d + (lh - fontSize) * 0.5 * d;
    const text = el.textContent.trim();
    const singleLine = box.height <= lh * 1.45;
    if (singleLine) {
      g.fillText(text, cx, ly);
    } else {
      const maxW = box.width * d + 1;
      const lines = [];
      let line = '';
      for (const word of text.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (line && g.measureText(next).width > maxW) {
          lines.push(line);
          line = word;
        } else {
          line = next;
        }
      }
      if (line) lines.push(line);
      for (const row of lines) {
        g.fillText(row, cx, ly);
        ly += lh * d;
      }
    }
    g.globalAlpha = 1;
    g.shadowColor = 'transparent';
    g.shadowBlur = 0;
  }

  const trail = WAVE_COLORS.map(() => ({ y: null }));
  const trailLag = [0.14, 0.28, 0.44, 0.64, 0.9];
  let lastPaint = performance.now();

  function paint() {
    const now = performance.now();
    const dt = Math.min((now - lastPaint) / 1000, 0.05);
    lastPaint = now;
    if (art.width !== W || art.height !== H) {
      art.width = W;
      art.height = H;
    }
    g.clearRect(0, 0, W, H);
    const titleAlpha = parseFloat(getComputedStyle(titles).opacity) || 0;
    const cornerAlpha = parseFloat(getComputedStyle(corners).opacity) || 0;
    const scrollAlpha = parseFloat(getComputedStyle(scroll).opacity) || 0;
    if (titleAlpha > 0.004) {
      drawLabel(document.querySelector('h1'), titleAlpha);
      drawLabel(document.querySelector('.dek'), titleAlpha);
    }
    if (cornerAlpha > 0.004) {
      const timerOn = document.body.classList.contains('has-timer');
      document.querySelectorAll('#corners .corner').forEach((el) => {
        if (timerOn && el.classList.contains('tl')) return;
        drawLabel(el, cornerAlpha);
      });
    }
    if (scrollAlpha > 0.004) {
      const liveTop = scroll.getBoundingClientRect().top;
      let lead = liveTop;
      for (let i = 0; i < trail.length; i++) {
        if (trail[i].y == null) trail[i].y = liveTop;
        const follow = 1 - Math.exp(-dt / trailLag[i]);
        trail[i].y += (lead - trail[i].y) * follow;
        lead = trail[i].y;
      }
      for (let i = trail.length - 1; i >= 0; i--) {
        const lag = trail[i].y - liveTop;
        const fall = Math.pow(1 - (i + 1) / (trail.length + 1), 0.85);
        const seen = Math.min(1, Math.abs(lag) / 0.35);
        const color = WAVE_COLORS[i];
        drawLabel(scroll, scrollAlpha * fall * seen, {
          color: `rgb(${color[0]}, ${color[1]}, ${color[2]})`,
          top: liveTop + lag * 4.5,
          shadow: false,
        });
      }
      drawLabel(scroll, scrollAlpha);
    } else {
      trail.forEach((echo) => { echo.y = null; });
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, artTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
  }

  let W = 0;
  let H = 0;
  let R = 1;
  let d = 1;
  let x;
  let y;
  let tx;
  let ty;
  let vx = 0;
  let vy = 0;
  let last = 0;
  let moved = false;

  function size() {
    d = Math.min(devicePixelRatio || 1, 2);
    W = c.width = Math.max(1, Math.floor(c.clientWidth * d));
    H = c.height = Math.max(1, Math.floor(c.clientHeight * d));
    R = Math.min(W, H) * 0.24;
    gl.bindTexture(gl.TEXTURE_2D, waveTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, waveTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (x === undefined) {
      x = tx = W * 0.62;
      y = ty = H * 0.58;
    }
  }

  function aim(e) {
    const b = c.getBoundingClientRect();
    tx = (e.clientX - b.left) * d;
    ty = H - (e.clientY - b.top) * d;
    moved = true;
  }

  let revealed = false;

  function revealTexts() {
    if (revealed) return;
    revealed = true;
    titles.classList.add('is-on');
    if (calm) {
      corners.classList.add('is-on');
      scroll.classList.add('is-on');
      return;
    }
    setTimeout(() => corners.classList.add('is-on'), STEP);
    setTimeout(() => scroll.classList.add('is-on'), STEP * 2);
  }

  addEventListener('resize', size);

  const mouseHero = matchMedia('(any-hover: hover) and (any-pointer: fine)').matches;
  if (calm || !mouseHero) revealTexts();

  function fromMouse(e) {
    if (e.pointerType === 'mouse') return true;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') return false;
    return mouseHero;
  }

  addEventListener('pointermove', (e) => {
    if (!fromMouse(e)) return;
    aim(e);
    if (!e.movementX && !e.movementY) return;
    revealTexts();
  });
  addEventListener('pointerdown', (e) => {
    if (fromMouse(e)) aim(e);
    revealTexts();
  });

  size();

  function frame(ms) {
    const t = ms / 1000;
    const dt = Math.min(t - last, 0.05);
    last = t;

    if (!moved && !calm) {
      const padX = Math.min(W * 0.42, R * 0.78);
      const padY = Math.min(H * 0.42, R * 0.78);
      tx = W * 0.5 + (W * 0.5 - padX) * Math.sin(t * 0.46);
      ty = H * 0.5 + (H * 0.5 - padY) * Math.cos(t * 0.33);
    }

    const pull = 0.9;
    const drag = 2.1;
    vx += ((tx - x) * pull - vx * drag) * dt;
    vy += ((ty - y) * pull - vy * drag) * dt;
    x += vx * dt;
    y += vy * dt;

    paint();

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, W, H);
    gl.useProgram(waveProg);
    gl.uniform1f(wU.t, calm ? 0 : t * WAVE_SLOW);
    gl.uniform1f(wU.speed, SPEED);
    gl.uniform1f(wU.reach, REACH);
    gl.uniform1f(wU.spacing, SPACING);
    gl.uniform1f(wU.grain, GRAIN);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(bubbleProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, waveTex);
    gl.uniform1i(bU.waves, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, artTex);
    gl.uniform1i(bU.art, 1);
    gl.uniform2f(bU.res, W, H);
    gl.uniform2f(bU.pos, x, y);
    gl.uniform2f(bU.vel, calm ? 0 : vx, calm ? 0 : vy);
    gl.uniform1f(bU.t, calm ? 0 : t);
    gl.uniform1f(bU.R, R);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

const reveal = document.getElementById('brief-reveal');
const stage = document.querySelector('.stage');

document.querySelectorAll('.watermark p').forEach((paragraph) => {
  const line = document.createElement('p');
  const words = paragraph.textContent.trim().split(/\s+/);
  words.forEach((word, index) => {
    const span = document.createElement('span');
    span.textContent = word;
    if (calm) span.classList.add('is-on');
    line.appendChild(span);
    if (index < words.length - 1) line.appendChild(document.createTextNode(' '));
  });
  reveal.appendChild(line);
});

function placeBriefFade() {
  const brief = document.getElementById('brief');
  const last = brief.querySelector('.watermark p:last-child');
  const top = last.getBoundingClientRect().top - brief.getBoundingClientRect().top;
  brief.style.setProperty('--fade-top', `${Math.max(0, top)}px`);
}

placeBriefFade();
addEventListener('resize', placeBriefFade);
if (document.fonts) {
  document.fonts.ready.then(() => {
    placeBriefFade();
    placeTimeline();
    if (!chapterTicking) {
      chapterTicking = true;
      requestAnimationFrame(updateChapters);
    }
  });
}

function updateReveal() {
  const trigger = window.innerHeight * 0.68;
  reveal.querySelectorAll('span').forEach((word) => {
    if (word.getBoundingClientRect().top < trigger) word.classList.add('is-on');
  });
}

function recessHero() {
  const progress = Math.min(1, Math.max(0, window.scrollY / window.innerHeight));
  const scale = 1 + progress * 0.28;
  const shift = `scale(${scale})`;
  c.style.transform = shift;
  stage.style.transform = shift;
}

const chapters = [...document.querySelectorAll('.chapter')];
const leadChapters = chapters.filter((chapter) => chapter.querySelector('.chapter-title'));
const copyChapters = chapters.filter((chapter) => chapter.querySelector('.chapter-body') && !chapter.querySelector('.chapter-title'));

copyChapters.forEach((chapter) => splitWords(chapter.querySelector('.chapter-body')));
document.querySelectorAll('.fall-lead, .fall-answer, .fall-change-line, .fall-close, .proto-lead, .proto-shift, .proto-browser-lead, .proto-browser-rest, .proto-v3-lead, .proto2-lead, .proto2-next, .ascii-a, .ascii-b, .ascii-c').forEach(splitWords);
const chapterIntro = new WeakMap();
const rulerNav = document.getElementById('ruler-nav');
const rulerItems = [...document.querySelectorAll('.ruler-item')];

function spanRange(value, start, end) {
  return Math.min(1, Math.max(0, (value - start) / (end - start)));
}

function mobileSectionLead(section) {
  if (!section || !matchMedia('(max-width: 800px)').matches) return 0;
  const lead = section.firstElementChild;
  return lead && lead.classList.contains('chapter-break') ? lead.offsetHeight : 0;
}

function easeInOut(value) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

const LINE_STOPS = [0, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100];
const LINE_DELAY = 400;
const LINE_MS = 2000;

function paintLineMask(line, amount) {
  if (!line) return;
  const feather = 0.42;
  const stops = LINE_STOPS.map((percent) => {
    const place = percent / 100;
    const alpha = easeInOut((amount - place * (1 - feather)) / feather);
    return `rgba(0,0,0,${alpha.toFixed(3)}) ${percent}%`;
  });
  const mask = `linear-gradient(90deg, ${stops.join(',')})`;
  line.style.webkitMaskImage = mask;
  line.style.maskImage = mask;
}

function paintLine(chapter, amount) {
  paintLineMask(chapter.querySelector('.chapter-line'), amount);
}

function markCount(nodes, amount) {
  const count = Math.floor(amount * nodes.length + 0.001);
  nodes.forEach((node, index) => node.classList.toggle('is-on', index < count));
}

function splitWords(body) {
  const words = body.textContent.trim().split(/\s+/);
  body.textContent = '';
  words.forEach((word, index) => {
    const span = document.createElement('span');
    span.className = 'word';
    span.textContent = word;
    if (calm) span.classList.add('is-on');
    body.appendChild(span);
    if (index < words.length - 1) body.appendChild(document.createTextNode(' '));
  });
}

leadChapters.forEach((chapter) => {
  const title = chapter.querySelector('.chapter-title');
  const chars = [...title.textContent];
  title.textContent = '';
  chars.forEach((char) => {
    if (char === ' ') {
      title.appendChild(document.createTextNode(' '));
      return;
    }
    const span = document.createElement('span');
    span.className = 'char';
    span.textContent = char;
    if (calm) span.classList.add('is-on');
    title.appendChild(span);
  });

  const body = chapter.querySelector('.chapter-body');
  if (body) splitWords(body);

  if (calm) {
    chapter.style.setProperty('--shrink', '1');
    chapter.style.setProperty('--line', '1');
    paintLine(chapter, 1);
  }
});

const chapterBreaks = [...document.querySelectorAll('.chapter-break')];
const breakIntro = new WeakMap();

function splitBreakTitle(title) {
  const chars = [...title.textContent];
  title.textContent = '';
  chars.forEach((char) => {
    if (char === ' ') {
      title.appendChild(document.createTextNode(' '));
      return;
    }
    const span = document.createElement('span');
    span.className = 'char';
    span.textContent = char;
    if (calm) span.classList.add('is-on');
    title.appendChild(span);
  });
}

chapterBreaks.forEach((block) => {
  const title = block.querySelector('.chapter-break-title');
  if (title) splitBreakTitle(title);
  paintLineMask(block.querySelector('.chapter-line'), calm ? 1 : 0);
});

function updateChapterBreaks(now) {
  if (!matchMedia('(max-width: 800px)').matches) return false;
  const viewH = document.documentElement.clientHeight || window.innerHeight;
  let waiting = false;
  chapterBreaks.forEach((block) => {
    const rect = block.getBoundingClientRect();
    const entered = rect.top < viewH * 0.72 && rect.bottom > viewH * 0.18;
    if (entered && !breakIntro.has(block)) breakIntro.set(block, now);
    if (rect.bottom < 0 || rect.top > viewH) breakIntro.delete(block);

    const started = breakIntro.get(block);
    let intro = 0;
    if (calm) intro = 1;
    else if (started != null) intro = Math.min(1, (now - started) / 1700);
    if (rect.top < 0 && rect.bottom > viewH * 0.35) intro = 1;

    const letterP = Math.min(1, intro / 0.62);
    const lineElapsed = started == null ? 0 : now - started - LINE_DELAY;
    const lineP = calm ? 1 : easeInOut(lineElapsed / LINE_MS);
    markCount(block.querySelectorAll('.chapter-break-title .char'), calm ? 1 : letterP);
    paintLineMask(block.querySelector('.chapter-line'), intro >= 1 && started == null && rect.top < 0 ? 1 : lineP);
    if (!calm && started != null && now - started < LINE_DELAY + LINE_MS + 200) waiting = true;
  });
  return waiting;
}

let chapterTicking = false;
let rulerActive = 'thesis-question';

const rulerRow = rulerNav.querySelector('.ruler-row');
const mobileRuler = matchMedia('(max-width: 800px)');
let rulerX = 0;
let rulerVX = 0;
let rulerAnim = 0;
let rulerDragging = false;
let rulerSkipClick = false;
let rulerCarouselHold = false;
let rulerHoldId = null;
let rulerHoldTimer = 0;
let rulerDrag = null;

function isMobileRuler() {
  return mobileRuler.matches;
}

function rulerIndexOf(id) {
  return Math.max(0, rulerItems.findIndex((item) => item.dataset.section === id));
}

function rulerViewWidth() {
  const visual = window.visualViewport ? visualViewport.width : 0;
  const client = document.documentElement.clientWidth || 0;
  const nav = rulerNav.clientWidth || 0;
  const widths = [visual, client, nav].filter((value) => value > 0);
  return widths.length ? Math.min(...widths) : nav;
}

function rulerOffsetFor(index) {
  const item = rulerItems[index];
  if (!item) return 0;
  return rulerViewWidth() / 2 - (item.offsetLeft + item.offsetWidth / 2);
}

function applyRulerTransform(x, stretch) {
  rulerX = x;
  if (!isMobileRuler()) {
    rulerRow.style.transform = '';
    rulerNav.style.transform = '';
    return;
  }
  rulerRow.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
  const scale = stretch == null ? 1 : stretch;
  rulerNav.style.transform = Math.abs(scale - 1) < 0.001 ? '' : `scaleX(${scale.toFixed(4)})`;
}

function lightRulerIndex(index) {
  rulerItems.forEach((item, i) => item.classList.toggle('is-lit', i === index));
}

function nearestRulerIndex(x) {
  let best = 0;
  let bestDist = Infinity;
  rulerItems.forEach((item, index) => {
    const dist = Math.abs(rulerOffsetFor(index) - x);
    if (dist < bestDist) {
      bestDist = dist;
      best = index;
    }
  });
  return best;
}

function stopRulerAnim() {
  if (!rulerAnim) return;
  cancelAnimationFrame(rulerAnim);
  rulerAnim = 0;
}

function snapRulerTo(index, sling) {
  if (!isMobileRuler()) {
    applyRulerTransform(0, 1);
    return;
  }
  stopRulerAnim();
  const target = rulerOffsetFor(index);
  if (calm) {
    rulerVX = 0;
    applyRulerTransform(target, 1);
    return;
  }
  let x = rulerX;
  let v = sling ? rulerVX : 0;
  let stretch = sling ? 1.12 : 1.04;
  let last = performance.now();
  const stiffness = sling ? 0.2 : 0.16;
  const damping = sling ? 0.7 : 0.78;

  function tick(now) {
    const dt = Math.min(32, now - last) / 16.67;
    last = now;
    v = (v + (target - x) * stiffness * dt) * Math.pow(damping, dt);
    x += v * dt;
    stretch += (1 - stretch) * Math.min(1, 0.18 * dt);
    rulerVX = v;
    applyRulerTransform(x, stretch);
    if (Math.abs(target - x) < 0.35 && Math.abs(v) < 0.35) {
      rulerVX = 0;
      rulerAnim = 0;
      const settled = rulerOffsetFor(index);
      applyRulerTransform(settled, 1);
      return;
    }
    rulerAnim = requestAnimationFrame(tick);
  }

  rulerAnim = requestAnimationFrame(tick);
}

function holdRulerCarousel(id) {
  rulerCarouselHold = true;
  rulerHoldId = id;
  clearTimeout(rulerHoldTimer);
}

function releaseRulerCarouselSoon() {
  clearTimeout(rulerHoldTimer);
  rulerHoldTimer = setTimeout(() => {
    rulerCarouselHold = false;
    rulerHoldId = null;
  }, 220);
}

function goToRulerSection(id) {
  const section = document.getElementById(id);
  if (!section) return;
  const top = section.getBoundingClientRect().top + window.scrollY;
  if (isMobileRuler()) {
    holdRulerCarousel(id);
    clearTimeout(rulerHoldTimer);
    rulerHoldTimer = setTimeout(() => {
      rulerCarouselHold = false;
      rulerHoldId = null;
    }, 900);
  }
  window.scrollTo({ top, behavior: calm ? 'auto' : 'smooth' });
}

function setRulerActive(id) {
  if (rulerCarouselHold && rulerHoldId && id !== rulerHoldId) return;
  if (id === rulerActive) return;
  rulerActive = id;
  rulerItems.forEach((item) => {
    const on = item.dataset.section === id;
    item.classList.toggle('is-current', on);
    item.setAttribute('aria-current', on ? 'true' : 'false');
  });
  if (isMobileRuler() && !rulerDragging && !rulerCarouselHold) {
    snapRulerTo(rulerIndexOf(id), true);
  }
}

rulerItems.forEach((item) => {
  item.addEventListener('pointerenter', () => item.classList.add('is-hover'));
  item.addEventListener('pointerleave', () => item.classList.remove('is-hover'));
  item.addEventListener('click', (event) => {
    event.preventDefault();
    if (rulerSkipClick) {
      rulerSkipClick = false;
      return;
    }
    const id = item.dataset.section;
    if (isMobileRuler()) {
      const index = rulerIndexOf(id);
      lightRulerIndex(index);
      rulerActive = id;
      rulerItems.forEach((entry) => {
        const on = entry.dataset.section === id;
        entry.classList.toggle('is-current', on);
        entry.setAttribute('aria-current', on ? 'true' : 'false');
      });
      snapRulerTo(index, true);
    }
    goToRulerSection(id);
  });
});

const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    entry.target.dataset.visible = entry.isIntersecting ? '1' : '0';
  });
  const visible = chapters.filter((chapter) => chapter.dataset.visible === '1');
  if (!visible.length) return;
  const line = window.innerHeight * 0.34;
  let active = visible[0];
  visible.forEach((chapter) => {
    if (chapter.getBoundingClientRect().top <= line) active = chapter;
  });
  setRulerActive(active.id);
}, { rootMargin: '-6% 0px -48% 0px', threshold: [0, 0.2, 0.45, 0.7, 1] });

chapters.forEach((chapter) => sectionObserver.observe(chapter));

function updateRuler() {
  const lead = document.getElementById('thesis-question');
  const shrink = parseFloat(lead.style.getPropertyValue('--shrink') || '0');
  const shown = calm ? 1 : spanRange(shrink, 0.68, 0.96);
  rulerNav.style.setProperty('--nav', shown.toFixed(4));
  rulerNav.classList.toggle('is-live', shown > 0.72);
}

function setupMobileRuler() {
  if (!rulerRow) return;

  function recenter(sling) {
    if (!isMobileRuler()) {
      stopRulerAnim();
      rulerDragging = false;
      rulerNav.classList.remove('is-dragging');
      rulerItems.forEach((item) => item.classList.remove('is-lit'));
      applyRulerTransform(0, 1);
      return;
    }
    if (rulerDragging) return;
    snapRulerTo(rulerIndexOf(rulerActive), sling);
  }

  function endDrag(event) {
    if (!rulerDrag || (event && event.pointerId !== rulerDrag.id)) return;
    const dragged = rulerDrag.moved;
    const velocity = rulerDrag.vx;
    rulerDrag = null;
    rulerDragging = false;
    rulerNav.classList.remove('is-dragging');
    if (!dragged) {
      rulerItems.forEach((item) => item.classList.remove('is-lit'));
      return;
    }
    rulerSkipClick = true;
    rulerVX = velocity;
    const flick = Math.abs(velocity) > 1.4 ? velocity * 5.5 : 0;
    const index = nearestRulerIndex(rulerX + flick);
    const id = rulerItems[index].dataset.section;
    lightRulerIndex(index);
    rulerItems.forEach((item) => {
      const on = item.dataset.section === id;
      item.classList.toggle('is-current', on);
      item.setAttribute('aria-current', on ? 'true' : 'false');
    });
    rulerActive = id;
    snapRulerTo(index, true);
    goToRulerSection(id);
    setTimeout(() => {
      rulerItems.forEach((item) => item.classList.remove('is-lit'));
    }, 420);
  }

  rulerNav.addEventListener('pointerdown', (event) => {
    if (!isMobileRuler() || !rulerNav.classList.contains('is-live')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    stopRulerAnim();
    rulerDrag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startOffset: rulerX,
      lastX: event.clientX,
      lastT: performance.now(),
      vx: 0,
      trail: [{ x: event.clientX, t: performance.now() }],
      moved: false,
      axis: null,
    };
    try { rulerNav.setPointerCapture(event.pointerId); } catch (error) { /* drag still tracks on the nav */ }
  });

  rulerNav.addEventListener('pointermove', (event) => {
    if (!rulerDrag || event.pointerId !== rulerDrag.id) return;
    const dx = event.clientX - rulerDrag.startX;
    const dy = event.clientY - rulerDrag.startY;
    if (!rulerDrag.axis) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      rulerDrag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (rulerDrag.axis === 'y') return;
      rulerDragging = true;
      rulerNav.classList.add('is-dragging');
    }
    if (rulerDrag.axis !== 'x') return;
    event.preventDefault();
    rulerDrag.moved = true;
    const now = performance.now();
    rulerDrag.trail.push({ x: event.clientX, t: now });
    rulerDrag.trail = rulerDrag.trail.filter((point) => now - point.t < 90);
    const oldest = rulerDrag.trail[0];
    const span = Math.max(16, now - oldest.t);
    rulerDrag.vx = (event.clientX - oldest.x) / span * 16.67;
    rulerDrag.lastX = event.clientX;
    rulerDrag.lastT = now;
    const min = rulerOffsetFor(rulerItems.length - 1);
    const max = rulerOffsetFor(0);
    let next = rulerDrag.startOffset + dx;
    if (next > max) next = max + (next - max) * 0.34;
    if (next < min) next = min + (next - min) * 0.34;
    const stretch = 1 + Math.min(0.1, Math.abs(dx) * 0.00055);
    applyRulerTransform(next, stretch);
    lightRulerIndex(nearestRulerIndex(next));
  });

  rulerNav.addEventListener('pointerup', endDrag);
  rulerNav.addEventListener('pointercancel', endDrag);

  addEventListener('scroll', () => {
    if (rulerCarouselHold) releaseRulerCarouselSoon();
  }, { passive: true });

  addEventListener('resize', () => recenter(false));
  mobileRuler.addEventListener('change', () => recenter(false));
  if (document.fonts) document.fonts.ready.then(() => recenter(false));
  recenter(false);
}

setupMobileRuler();

function clampNum(min, value, max) {
  return Math.max(min, Math.min(max, value));
}

function placeIdeasMobile(chapter, shown) {
  const side = chapter.querySelector('.argument-side');
  if (!side) return;
  const screen = document.documentElement.clientHeight || window.innerHeight;
  chapter.style.setProperty('--body', '1');
  chapter.style.setProperty('--body-shift', '0');
  side.style.left = '';
  side.style.right = '';
  side.style.top = '';
  side.style.width = '';
  side.style.setProperty('--spread', '1');

  const lead = side.querySelector('.argument-lead');
  const bulletsOn = shown > screen * 0.28;
  lead.style.opacity = bulletsOn ? spanRange(shown, screen * 0.28, screen * 0.42).toFixed(3) : '0';

  const points = [...side.querySelectorAll('.argument-point')];
  points.forEach((point, index) => {
    point.classList.toggle('is-on', bulletsOn);
    point.querySelector('.point-title').classList.toggle('is-on', bulletsOn);
    point.style.width = '';
    point.style.transform = '';
    const copy = point.querySelector('.point-copy');
    if (!copy) return;
    const openAt = screen * (0.62 + index * 0.48);
    const desc = bulletsOn ? easeInOut(spanRange(shown, openAt, openAt + screen * 0.34)) : 0;
    copy.style.opacity = desc.toFixed(3);
    copy.style.gridTemplateRows = `${desc.toFixed(3)}fr`;
    const inner = copy.querySelector('.point-copy-inner');
    if (inner) inner.style.transform = `translateY(${((1 - desc) * -18).toFixed(1)}px)`;
    point.querySelectorAll('.point-head, .point-text').forEach((node) => {
      node.style.minHeight = '';
    });
  });

  const list = side.querySelector('.argument-points');
  list.style.height = '';
}

function placeIdeas(chapter, shown) {
  const side = chapter.querySelector('.argument-side');
  if (!side) return;
  if (matchMedia('(max-width: 800px)').matches) {
    placeIdeasMobile(chapter, shown);
    return;
  }
  const sticky = side.parentElement;
  const vw = sticky.clientWidth;
  const vh = sticky.clientHeight;
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const screen = window.innerHeight;
  const earlyPx = screen * 2.6;
  const spreadStart = earlyPx * 0.98;
  const spreadEnd = spreadStart + screen * 1.25;
  const spread = easeInOut(spanRange(shown, spreadStart, spreadEnd));
  const bodyFade = spanRange(shown, spreadStart, spreadStart + screen * 0.42);

  chapter.style.setProperty('--body', (1 - bodyFade).toFixed(3));
  chapter.style.setProperty('--body-shift', bodyFade.toFixed(3));

  const compactWidth = Math.min(22 * root, vw * 0.36);
  const compactRight = clampNum(28, vw * 0.04, 72);
  const compactTop = clampNum(180, vh * 0.34, 340);
  const spreadLeft = clampNum(32, vw * 0.045, 72);
  const spreadRight = clampNum(28, vw * 0.04, 72);
  const spreadWidth = Math.max(compactWidth, vw - spreadLeft - spreadRight);
  const compactLeft = vw - compactRight - compactWidth;
  const left = compactLeft + (spreadLeft - compactLeft) * spread;
  const width = compactWidth + (spreadWidth - compactWidth) * spread;

  side.style.left = `${left}px`;
  side.style.width = `${width}px`;
  side.style.right = 'auto';
  side.style.setProperty('--spread', spread.toFixed(4));

  const colGap = 35;
  const slot = Math.max(120, (width - colGap * 2) / 3);
  const pointW = compactWidth + (slot - compactWidth) * spread;
  const points = [...side.querySelectorAll('.argument-point')];
  const descStart = spreadEnd + screen * 0.04;

  points.forEach((point, index) => {
    const copy = point.querySelector('.point-copy');
    const begin = descStart + index * screen * 0.32;
    const desc = spread >= 0.995 ? spanRange(shown, begin, begin + screen * 0.26) : 0;
    if (copy) {
      copy.style.opacity = desc.toFixed(3);
      copy.style.gridTemplateRows = `${desc.toFixed(3)}fr`;
    }
    point.style.width = `${pointW}px`;
  });

  ['.point-head', '.point-text'].forEach((selector) => {
    const nodes = points.map((point) => point.querySelector(selector));
    nodes.forEach((node) => { node.style.minHeight = ''; });
    if (spread < 0.995) return;
    const tallest = Math.max(...nodes.map((node) => node.scrollHeight));
    nodes.forEach((node) => { node.style.minHeight = `${tallest}px`; });
  });

  const gap = Math.max(18, root * 1.35);
  let stack = 0;
  const placed = points.map((point) => {
    const y0 = stack;
    stack += point.offsetHeight + gap;
    return y0;
  });

  points.forEach((point, index) => {
    const x = Math.min(index * (slot + colGap) * spread, Math.max(0, width - pointW));
    const y = placed[index] * (1 - spread);
    point.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  });

  const list = side.querySelector('.argument-points');
  const stackH = Math.max(0, stack - gap);
  const spreadH = points.reduce((max, point) => Math.max(max, point.offsetHeight), 0);
  list.style.height = `${stackH + (spreadH - stackH) * spread}px`;

  const leadH = side.querySelector('.argument-lead').offsetHeight;
  const listMargin = parseFloat(getComputedStyle(list).marginTop) || 0;
  const sideHeight = leadH + listMargin + list.offsetHeight;
  const centeredTop = Math.max(96, (vh - sideHeight) / 2);
  const top = compactTop + (centeredTop - compactTop) * spread;
  side.style.top = `${top}px`;
}

const FALL_BLACK = [9, 8, 14];
const FALL_LOOP = ['#0F11FF', '#00DF7F', '#F2C90C', '#FF0000', '#F2C90C', '#00DF7F'].map((hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
});

function fallLoopColor(t) {
  const seg = FALL_LOOP.length;
  const x = (((t % 1) + 1) % 1) * seg;
  const i = Math.floor(x) % seg;
  const f = x - Math.floor(x);
  const a = FALL_LOOP[i];
  const b = FALL_LOOP[(i + 1) % seg];
  return a.map((channel, index) => Math.round(channel + (b[index] - channel) * f));
}

function articleColor(fraction, close) {
  const t = Math.min(1, Math.max(0, fraction));
  const tint = close ? Math.sin(t * Math.PI) : Math.sin(Math.min(t, 0.5) * Math.PI);
  const loop = fallLoopColor(t * 4);
  return loop.map((channel, index) => Math.round(FALL_BLACK[index] + (channel - FALL_BLACK[index]) * tint));
}

function paintArticleRail(rail, close) {
  const steps = 48;
  const height = Math.max(1, rail.offsetHeight);
  const run = close ? height : Math.max(height, window.innerHeight * 2.4);
  const stops = [];
  for (let i = 0; i <= steps; i += 1) {
    const rgb = articleColor(((i / steps) * height) / run, close);
    stops.push(`rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]}) ${((i / steps) * 100).toFixed(1)}%`);
  }
  rail.style.backgroundImage = `linear-gradient(to bottom, ${stops.join(',')})`;
  rail.style.backgroundSize = '100% 100%';
  rail.style.backgroundRepeat = 'no-repeat';
}

function placeFallChange(article) {
  const change = article.querySelector('.fall-change');
  if (!change) return;
  const screen = window.innerHeight;
  const stick = change.querySelector('.fall-change-stick');
  const ask = change.querySelector('.fall-change-ask');
  const line = change.querySelector('.fall-change-line');
  const words = [...change.querySelectorAll('.fall-gesture-word')];
  const descs = [...change.querySelectorAll('.fall-gesture-desc')];
  const shiftIs = change.querySelector('.fall-shift-is');
  const arrow = change.querySelector('.fall-shift-arrow');
  const bar = change.querySelector('.fall-shift-bar');
  const fill = change.querySelector('.fall-shift-fill');
  const cream = [244, 241, 234];
  const green = [0, 223, 127];
  change.style.opacity = spanRange(screen * 0.84 - change.getBoundingClientRect().top, 0, screen * 0.16).toFixed(3);
  const travel = Math.max(1, change.offsetHeight - stick.offsetHeight);
  const raw = spanRange(-change.getBoundingClientRect().top + screen * 0.14, 0, travel);
  const shrinkAsk = easeInOut(spanRange(raw, 0.06, 0.22));
  const askMax = Math.min(4.8, (stick.clientWidth * 0.98) / Math.max(1, ask.scrollWidth));
  ask.style.transform = `scale(${(askMax + (1 - askMax) * shrinkAsk).toFixed(3)})`;
  ask.style.color = `rgb(${cream.map((channel, index) => Math.round(channel + (green[index] - channel) * shrinkAsk)).join(',')})`;
  markCount(line.querySelectorAll('.word'), spanRange(raw, 0.20, 0.36));
  const shrink = easeInOut(spanRange(raw, 0.46, 0.58));
  const room = stick.clientWidth - words[1].offsetLeft - 16;
  const wordMax = Math.min(4.4, room / Math.max(1, words[1].scrollWidth));
  const bodyScale = wordMax + (1 - wordMax) * shrink;
  const toSmall = easeInOut(spanRange(raw, 0.90, 0.94));
  const scale = bodyScale * (1 - toSmall * 0.44);
  const lift = (1 - shrink) * 12;
  const focus = spanRange(raw, 0.60, 0.66);
  const back = spanRange(raw, 0.88, 0.92);
  const dim = 1 - 0.5 * Math.max(0, focus - back);
  words.forEach((word, index) => {
    const appear = spanRange(raw, 0.32 + index * 0.06, 0.40 + index * 0.06);
    word.style.opacity = (appear * dim).toFixed(3);
    word.style.color = `rgb(${cream.map((channel, i) => Math.round(channel + (green[i] - channel) * toSmall)).join(',')})`;
    word.style.transform = `translateY(${lift.toFixed(2)}vh) scale(${scale.toFixed(3)})`;
  });
  const leave = 1 - easeInOut(spanRange(raw, 0.88, 0.92));
  shiftIs.style.opacity = (spanRange(raw, 0.58, 0.63) * leave).toFixed(3);
  arrow.style.opacity = (spanRange(raw, 0.62, 0.66) * leave).toFixed(3);
  bar.style.opacity = (spanRange(raw, 0.65, 0.69) * leave).toFixed(3);
  fill.style.setProperty('--rise', easeInOut(spanRange(raw, 0.67, 0.74)).toFixed(3));
  descs.forEach((desc, index) => {
    const shown = easeInOut(spanRange(raw, 0.92 + index * 0.015, 0.97 + index * 0.015));
    const pull = words[index].offsetHeight * toSmall * 0.44;
    desc.style.opacity = shown.toFixed(3);
    desc.style.transform = `translateY(${((1 - shown) * 12 - pull).toFixed(1)}px)`;
  });
  change.querySelectorAll('.fall-clip').forEach((clip, index) => {
    const pop = easeInOut(spanRange(raw, 0.96 + index * 0.02, 1));
    clip.style.opacity = pop.toFixed(3);
    clip.style.transform = `translateY(${((1 - pop) * 14).toFixed(1)}px)`;
  });
}

function placePrototype(article) {
  const proto = article.querySelector('.proto');
  if (!proto) return;
  const screen = window.innerHeight;
  const stick = proto.querySelector('.proto-stick');
  const lead = proto.querySelector('.proto-lead');
  const heads = [...proto.querySelectorAll('.proto-head')];
  const shots = [...proto.querySelectorAll('.proto-shot')];
  const travel = Math.max(1, proto.offsetHeight - stick.offsetHeight);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  const raw = spanRange(-proto.getBoundingClientRect().top + pin, 0, travel);
  markCount(lead.querySelectorAll('.word'), spanRange(raw, 0.04, 0.26));
  const rise = easeInOut(spanRange(raw, 0.3, 0.46));
  lead.style.transform = `translateY(${((1 - rise) * 22).toFixed(2)}vh)`;
  heads.forEach((head, index) => {
    const shown = easeInOut(spanRange(raw, 0.5 + index * 0.06, 0.64 + index * 0.04));
    head.style.opacity = shown.toFixed(3);
    head.style.transform = `translateY(${((1 - shown) * 18).toFixed(1)}px)`;
  });
  shots.forEach((shot, index) => {
    const pair = index % 2;
    const pop = rise < 1 ? 0 : easeInOut(spanRange(raw, 0.74 + pair * 0.08, 0.9 + pair * 0.05));
    shot.style.opacity = pop.toFixed(3);
    shot.style.transform = `translateY(${((1 - pop) * 16).toFixed(1)}px)`;
  });
  placeVolume(article.querySelector('.proto-v2 .proto-volume'));
  const shift = article.querySelector('.proto-shift');
  const browser = article.querySelector('.proto-browser');
  const note = article.querySelector('.proto-browser-note');
  if (shift) {
    const top = shift.getBoundingClientRect().top;
    markCount(shift.querySelectorAll('.word'), spanRange(screen * 0.84 - top, 0, screen * 0.24));
  }
  if (browser) {
    const top = browser.getBoundingClientRect().top;
    const shown = easeInOut(spanRange(screen * 0.88 - top, 0, screen * 0.18));
    browser.style.opacity = shown.toFixed(3);
    browser.style.transform = `translateY(${((1 - shown) * 18).toFixed(1)}px)`;
  }
  if (note) {
    const top = note.getBoundingClientRect().top;
    const leadWords = [...note.querySelectorAll('.proto-browser-lead .word')];
    const restWords = [...note.querySelectorAll('.proto-browser-rest .word')];
    const words = [...leadWords, ...restWords];
    const count = Math.floor(spanRange(screen * 0.82 - top, 0, screen * 0.3) * words.length + 0.001);
    words.forEach((word, index) => word.classList.toggle('is-on', index < count));
    const click = note.parentElement.querySelector('.proto-click');
    if (click) click.style.opacity = count >= leadWords.length ? '1' : '0';
  }
  placeV3(article);
}

function placeVolume(volume) {
  if (!volume) return;
  const large = volume.querySelector('.proto-volume-large');
  const small = volume.parentElement.querySelector('.proto-break');
  if (!large || !small) return;
  const pin = parseFloat(getComputedStyle(large).top) || 0;
  const travel = Math.max(1, volume.offsetHeight - large.offsetHeight);
  const raw = spanRange(-volume.getBoundingClientRect().top + pin, 0, travel);
  const shrink = easeInOut(spanRange(raw, 0.16, 0.74));
  const swap = easeInOut(spanRange(raw, 0.64, 0.88));
  const largeSize = parseFloat(getComputedStyle(large).fontSize) || 1;
  const smallSize = parseFloat(getComputedStyle(small).fontSize) || largeSize;
  const scale = 1 - shrink * (1 - smallSize / largeSize);
  const lift = (1 - shrink) * 18;
  large.style.transform = `translateY(${lift.toFixed(2)}vh) scale(${scale.toFixed(4)})`;
  large.style.opacity = (1 - swap).toFixed(3);
  small.style.opacity = swap.toFixed(3);
}

function placeV3(article) {
  const block = article.querySelector('.proto-v3');
  if (!block) return;
  const volume = block.querySelector('.proto-volume');
  placeVolume(volume);
  const stage = block.querySelector('.proto-v3-stage');
  const stick = block.querySelector('.proto-v3-stick');
  const rise = block.querySelector('.proto-final-rise');
  const finalShot = block.querySelector('.proto-final');
  const full = rise ? rise.offsetHeight : 0;
  const openStick = stick.offsetHeight - (finalShot ? finalShot.offsetHeight : 0) + full;
  const travel = Math.max(1, stage.offsetHeight - openStick);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  const raw = spanRange(-stage.getBoundingClientRect().top + pin, 0, travel);
  markCount(block.querySelectorAll('.proto-v3-lead .word'), spanRange(raw, 0.02, 0.18));
  block.querySelectorAll('.proto-change').forEach((change, index) => {
    change.classList.toggle('is-num', raw >= 0.24 + index * 0.1);
    change.classList.toggle('is-title', raw >= 0.52 + index * 0.08);
    change.classList.toggle('is-desc', raw >= 0.76 + index * 0.06);
  });
  if (finalShot && rise) {
    const shown = easeInOut(spanRange(raw, 0.82, 1));
    finalShot.style.height = `${(full * shown).toFixed(1)}px`;
    rise.style.transform = `translateY(${((1 - shown) * 12).toFixed(2)}vh)`;
  }
}

function placeProto2(article) {
  const block = article.querySelector('.proto2');
  if (!block) return;
  const stick = block.querySelector('.proto2-stick');
  const travel = Math.max(1, block.offsetHeight - stick.offsetHeight);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  const raw = spanRange(-block.getBoundingClientRect().top + pin, 0, travel);
  markCount(block.querySelectorAll('.proto2-lead .word'), spanRange(raw, 0.02, 0.22));
  markCount(block.querySelectorAll('.proto2-next .word'), spanRange(raw, 0.24, 0.42));
  const copy = block.querySelector('.proto2-copy');
  const rise = easeInOut(spanRange(raw, 0.46, 0.6));
  if (copy) copy.style.transform = `translateY(${((1 - rise) * 22).toFixed(2)}vh)`;
  const v1 = article.querySelector('.ver-1 .proto-break');
  if (v1) v1.style.opacity = easeInOut(spanRange(raw, 0.58, 0.72)).toFixed(3);
  block.querySelectorAll('.proto2-dir .proto-head').forEach((head, index) => {
    const shown = easeInOut(spanRange(raw, 0.62 + index * 0.04, 0.74 + index * 0.03));
    head.style.opacity = shown.toFixed(3);
    head.style.transform = `translateY(${((1 - shown) * 18).toFixed(1)}px)`;
  });
  block.querySelectorAll('.proto2-dir .proto-shot').forEach((shot, index) => {
    const pair = index % 2;
    const pop = rise < 1 ? 0 : easeInOut(spanRange(raw, 0.78 + pair * 0.06, 0.92 + pair * 0.04));
    shot.style.opacity = pop.toFixed(3);
    shot.style.transform = `translateY(${((1 - pop) * 16).toFixed(1)}px)`;
    shot.style.pointerEvents = pop > 0.98 ? 'auto' : 'none';
  });
}

document.querySelectorAll('.led-mute').forEach((button) => {
  const video = button.parentElement.querySelector('video');
  const paint = () => {
    button.setAttribute('aria-pressed', String(video.muted));
    button.setAttribute('aria-label', video.muted ? 'Unmute' : 'Mute');
  };
  button.addEventListener('click', () => {
    video.muted = !video.muted;
    paint();
    if (!video.muted) video.play().catch(() => {});
  });
});

document.querySelectorAll('.proto2-play').forEach((button) => {
  const audio = button.parentElement.querySelector('audio');
  const setPlaying = (playing) => {
    button.classList.toggle('is-playing', playing);
    button.setAttribute('aria-label', playing ? 'pause' : 'play');
  };
  button.addEventListener('click', () => {
    if (audio.paused) {
      audio.play();
      setPlaying(true);
    } else {
      audio.pause();
      setPlaying(false);
    }
  });
  audio.addEventListener('ended', () => setPlaying(false));
});

function placeAscii(article) {
  const block = article.querySelector('.ascii-turn');
  if (!block) return;
  const stick = block.querySelector('.ascii-stick');
  const second = block.querySelector('.ascii-b');
  if (!block.full) {
    second.style.display = 'block';
    block.full = stick.offsetHeight;
    second.style.display = 'none';
  }
  const travel = Math.max(1, block.offsetHeight - block.full);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  const raw = spanRange(-block.getBoundingClientRect().top + pin, 0, travel);
  markCount(block.querySelectorAll('.ascii-a .word'), spanRange(raw, 0.02, 0.36));
  second.style.display = raw >= 0.46 ? 'block' : 'none';
  markCount(second.querySelectorAll('.word'), spanRange(raw, 0.46, 0.82));
}

function placePanic(article) {
  const block = article.querySelector('.panic');
  if (!block) return;
  const stick = block.querySelector('.panic-stick');
  const so = block.querySelector('.ascii-so');
  const panicked = block.querySelector('.ascii-panicked');
  if (!block.full) {
    panicked.style.display = 'block';
    block.full = stick.offsetHeight;
    panicked.style.display = 'none';
  }
  const travel = Math.max(1, block.offsetHeight - block.full);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  const raw = spanRange(-block.getBoundingClientRect().top + pin, 0, travel);
  const line = easeInOut(spanRange(raw, 0.08, 0.28));
  so.style.opacity = line.toFixed(3);
  so.style.transform = `translateY(${((1 - line) * 36).toFixed(1)}px)`;
  const hit = easeInOut(spanRange(raw, 0.48, 0.72));
  panicked.style.display = hit > 0 ? 'block' : 'none';
  panicked.style.opacity = hit.toFixed(3);
  panicked.style.transform = `translateY(${((1 - hit) * 48).toFixed(1)}px)`;
  const after = article.querySelector('.ascii-after');
  if (!after) return;
  const afterStick = after.querySelector('.ascii-stick');
  const afterTravel = Math.max(1, after.offsetHeight - afterStick.offsetHeight);
  const afterPin = parseFloat(getComputedStyle(afterStick).top) || 0;
  const afterRaw = spanRange(-after.getBoundingClientRect().top + afterPin, 0, afterTravel);
  markCount(after.querySelectorAll('.ascii-c .word'), spanRange(afterRaw, 0.12, 0.55));
}

function placePad(article) {
  placeVolume(article.querySelector('.ver-2 .proto-volume'));
  const intro = article.querySelector('.pad');
  if (intro) {
    const stick = intro.querySelector('.pad-stick');
    const lead = intro.querySelector('.pad-lead');
    const reveal = intro.querySelector('.pad-reveal');
    const doubt = intro.querySelector('.pad-doubt');
    const photo = intro.querySelector('.pad-photo');
    const over = intro.querySelector('.pad-over');
    const tiles = [...intro.querySelectorAll('.pad-tile')];
    const video = intro.querySelector('video');
    if (!intro.full) {
      const leadHeld = lead.style.maxHeight;
      const revealHeld = reveal.style.maxHeight;
      lead.style.maxHeight = '0px';
      reveal.style.maxHeight = 'none';
      intro.full = stick.offsetHeight;
      lead.style.maxHeight = leadHeld;
      reveal.style.maxHeight = revealHeld;
    }
    const travel = Math.max(1, intro.offsetHeight - intro.full);
    const pin = parseFloat(getComputedStyle(stick).top) || 0;
    const raw = spanRange(-intro.getBoundingClientRect().top + pin, 0, travel);
    const leadIn = easeInOut(spanRange(raw, 0.02, 0.1));
    const photoIn = easeInOut(spanRange(raw, 0.12, 0.24));
    const lift = easeInOut(spanRange(raw, 0.32, 0.44));
    const rise = easeInOut(spanRange(raw, 0.48, 0.58));
    const leave = easeInOut(spanRange(raw, 0.72, 0.84));
    const drop = easeInOut(spanRange(raw, 0.86, 0.94));
    lead.style.opacity = (leadIn * (1 - lift)).toFixed(3);
    lead.style.maxHeight = `${(lead.scrollHeight * (1 - lift)).toFixed(1)}px`;
    lead.style.transform = `translateY(${((1 - leadIn) * 36).toFixed(1)}px)`;
    photo.style.opacity = photoIn.toFixed(3);
    photo.style.transform = `translateY(${((1 - photoIn) * 48).toFixed(1)}px)`;
    const readY = photo.offsetHeight * 0.5 + over.offsetHeight * 0.45;
    const awayY = photo.offsetHeight + over.offsetHeight + 28;
    const y = rise * readY + leave * (awayY - readY);
    over.style.opacity = rise > 0.02 ? '1' : '0';
    over.style.transform = `translateY(${(-y).toFixed(1)}px)`;
    reveal.style.maxHeight = `${(doubt.scrollHeight * drop).toFixed(1)}px`;
    doubt.style.opacity = drop.toFixed(3);
    doubt.style.transform = `translateY(${((1 - drop) * 42).toFixed(1)}px)`;
    tiles.forEach((tile, index) => {
      const pop = easeInOut(spanRange(raw, 0.94 + index * 0.015, 0.97 + index * 0.01));
      tile.style.opacity = pop.toFixed(3);
      tile.style.transform = `scale(${(0.9 + pop * 0.1).toFixed(3)})`;
    });
    if (video) {
      if (parseFloat(tiles[1].style.opacity) > 0.15) video.play().catch(() => {});
      else video.pause();
    }
  }
  const hard = article.querySelector('.pad-hard');
  if (!hard) return;
  const hardStick = hard.querySelector('.pad-stick');
  const line = hard.querySelector('.pad-hard-line');
  const hardTravel = Math.max(1, hard.offsetHeight - hardStick.offsetHeight);
  const hardPin = parseFloat(getComputedStyle(hardStick).top) || 0;
  const hardRaw = spanRange(-hard.getBoundingClientRect().top + hardPin, 0, hardTravel);
  const rise = easeInOut(spanRange(hardRaw, 0.12, 0.42));
  line.style.opacity = rise.toFixed(3);
  line.style.transform = `translateY(${((1 - rise) * 64).toFixed(1)}px)`;
}

function placeFilm(article) {
  placeVolume(article.querySelector('.ver-4 .proto-volume'));
  const block = article.querySelector('.film');
  if (!block) return;
  const stick = block.querySelector('.film-stick');
  const lead = block.querySelector('.film-lead');
  const row = block.querySelector('.film-row');
  const travel = Math.max(1, block.offsetHeight - stick.offsetHeight);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  const raw = spanRange(-block.getBoundingClientRect().top + pin, 0, travel);
  const leadIn = easeInOut(spanRange(raw, 0.08, 0.36));
  const rowIn = easeInOut(spanRange(raw, 0.46, 0.74));
  lead.style.opacity = leadIn.toFixed(3);
  lead.style.transform = `translateY(${((1 - leadIn) * 52).toFixed(1)}px)`;
  row.style.opacity = rowIn.toFixed(3);
  row.style.transform = `translateY(${((1 - rowIn) * 64).toFixed(1)}px)`;
}

function placeBook(article) {
  placeVolume(article.querySelector('.ver-5 .proto-volume'));
  const block = article.querySelector('.book');
  if (!block) return;
  const stick = block.querySelector('.book-stick');
  const lead = block.querySelector('.book-lead');
  const shot = block.querySelector('.book-shot');
  const travel = Math.max(1, block.offsetHeight - stick.offsetHeight);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  const raw = spanRange(-block.getBoundingClientRect().top + pin, 0, travel);
  const leadIn = easeInOut(spanRange(raw, 0.08, 0.36));
  const shotIn = easeInOut(spanRange(raw, 0.46, 0.74));
  lead.style.opacity = leadIn.toFixed(3);
  lead.style.transform = `translateY(${((1 - leadIn) * 52).toFixed(1)}px)`;
  shot.style.opacity = shotIn.toFixed(3);
  shot.style.transform = `translateY(${((1 - shotIn) * 64).toFixed(1)}px)`;
}

const TREAT_NAMES = ['Original', 'Black and White', 'threshold', 'pattern', 'light correction curve'];

function placeTile(article) {
  const block = article.querySelector('.tile');
  if (!block) return;
  const stick = block.querySelector('.tile-stick');
  const lead = block.querySelector('.tile-lead');
  const next = block.querySelector('.tile-next');
  const shot = block.querySelector('.tile-shot');
  const travel = Math.max(1, block.offsetHeight - stick.offsetHeight);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  const raw = spanRange(-block.getBoundingClientRect().top + pin, 0, travel);
  const leadIn = easeInOut(spanRange(raw, 0.06, 0.28));
  const nextIn = easeInOut(spanRange(raw, 0.32, 0.54));
  const shotIn = easeInOut(spanRange(raw, 0.6, 0.82));
  lead.style.opacity = leadIn.toFixed(3);
  lead.style.transform = `translateY(${((1 - leadIn) * 48).toFixed(1)}px)`;
  next.style.opacity = nextIn.toFixed(3);
  next.style.transform = `translateY(${((1 - nextIn) * 48).toFixed(1)}px)`;
  shot.style.opacity = shotIn.toFixed(3);
  shot.style.transform = `translateY(${((1 - shotIn) * 64).toFixed(1)}px)`;
}

function placeTreat(article) {
  const block = article.querySelector('.treat');
  if (!block) return;
  const stick = block.querySelector('.treat-stick');
  const title = block.querySelector('.treat-title');
  const evoke = block.querySelector('.treat-evoke');
  const large = block.querySelector('.treat-large');
  const name = block.querySelector('.treat-name');
  const frame = block.querySelector('.treat-frame');
  const stills = [...frame.querySelectorAll('img')];
  const travel = Math.max(1, block.offsetHeight - stick.offsetHeight);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  const raw = spanRange(-block.getBoundingClientRect().top + pin, 0, travel);
  const evokeIn = easeInOut(spanRange(raw, 0.02, 0.1));
  const largeIn = easeInOut(spanRange(raw, 0.12, 0.22));
  const shrink = easeInOut(spanRange(raw, 0.26, 0.42));
  const swap = easeInOut(spanRange(raw, 0.36, 0.46));
  evoke.style.maxHeight = `${(evoke.scrollHeight * (1 - shrink)).toFixed(1)}px`;
  evoke.style.opacity = (evokeIn * (1 - shrink)).toFixed(3);
  evoke.style.transform = `translateY(${((1 - evokeIn) * 36).toFixed(1)}px)`;
  const largeSize = parseFloat(getComputedStyle(large).fontSize) || 1;
  const smallSize = parseFloat(getComputedStyle(title).fontSize) || largeSize;
  const scale = 1 - shrink * (1 - smallSize / largeSize);
  const rest = title.offsetHeight + evoke.scrollHeight + (1 - largeIn) * 28;
  const y = rest + (title.offsetTop - rest) * shrink;
  large.style.opacity = (largeIn * (1 - swap)).toFixed(3);
  large.style.transform = `translateY(${y.toFixed(1)}px) scale(${scale.toFixed(4)})`;
  title.style.opacity = swap.toFixed(3);
  const fades = stills.map((_, index) => easeInOut(spanRange(raw, 0.5 + index * 0.09, 0.56 + index * 0.09)));
  stills.forEach((img, index) => {
    const off = index < fades.length - 1 ? fades[index + 1] : 0;
    img.style.opacity = Math.max(0, fades[index] - off).toFixed(3);
  });
  let active = 0;
  fades.forEach((fade, index) => {
    if (fade > 0.45) active = index;
  });
  const shown = fades[0];
  name.textContent = TREAT_NAMES[active];
  name.style.opacity = shown.toFixed(3);
  frame.style.opacity = shown.toFixed(3);
}

function placeReturn(article) {
  placeVolume(article.querySelector('.ver-6 .proto-volume'));
  const block = article.querySelector('.return');
  if (!block) return;
  const stick = block.querySelector('.return-stick');
  const line = block.querySelector('.return-line');
  const travel = Math.max(1, block.offsetHeight - stick.offsetHeight);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  const raw = spanRange(-block.getBoundingClientRect().top + pin, 0, travel);
  const rise = easeInOut(spanRange(raw, 0.12, 0.42));
  line.style.opacity = rise.toFixed(3);
  line.style.transform = `translateY(${((1 - rise) * 52).toFixed(1)}px)`;
  const next = article.querySelector('.ironic');
  if (!next) return;
  const nextStick = next.querySelector('.ironic-stick');
  const nextLine = next.querySelector('.ironic-line');
  const nextTravel = Math.max(1, next.offsetHeight - nextStick.offsetHeight);
  const nextPin = parseFloat(getComputedStyle(nextStick).top) || 0;
  const nextRaw = spanRange(-next.getBoundingClientRect().top + nextPin, 0, nextTravel);
  const nextRise = easeInOut(spanRange(nextRaw, 0.12, 0.42));
  nextLine.style.opacity = nextRise.toFixed(3);
  nextLine.style.transform = `translateY(${((1 - nextRise) * 52).toFixed(1)}px)`;
  placeLed(article);
}

function placeLed(article) {
  const block = article.querySelector('.led');
  if (!block) return;
  const stick = block.querySelector('.led-stick');
  const line = block.querySelector('.led-line');
  const hit = block.querySelector('.led-hit');
  const note = block.querySelector('.led-note');
  const shot = block.querySelector('.led-shot');
  const video = shot.querySelector('video');
  if (!block.full) {
    hit.style.display = 'block';
    block.full = stick.offsetHeight;
    hit.style.display = 'none';
  }
  const travel = Math.max(1, block.offsetHeight - block.full);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  const raw = spanRange(-block.getBoundingClientRect().top + pin, 0, travel);
  const leadIn = easeInOut(spanRange(raw, 0.06, 0.24));
  const burst = easeInOut(spanRange(raw, 0.36, 0.58));
  const clip = easeInOut(spanRange(raw, 0.66, 0.86));
  line.style.opacity = leadIn.toFixed(3);
  line.style.transform = `translateY(${((1 - leadIn) * 36).toFixed(1)}px)`;
  hit.style.display = burst > 0 ? 'block' : 'none';
  hit.style.opacity = burst.toFixed(3);
  hit.style.transform = `translateY(${((1 - burst) * 48).toFixed(1)}px)`;
  if (note) {
    note.style.opacity = clip.toFixed(3);
    note.style.transform = `translateY(${((1 - clip) * 36).toFixed(1)}px)`;
  }
  shot.style.opacity = clip.toFixed(3);
  shot.style.transform = `translateY(${((1 - clip) * 64).toFixed(1)}px)`;
  shot.style.pointerEvents = clip > 0.98 ? 'auto' : 'none';
  if (video) {
    if (clip > 0.15) video.play().catch(() => {});
    else video.pause();
  }
}

function placeSolder(article) {
  const block = article.querySelector('.solder');
  if (!block) return;
  const stick = block.querySelector('.solder-stick');
  const lead = block.querySelector('.solder-lead');
  const next = block.querySelector('.solder-next');
  const row = block.querySelector('.solder-row');
  const travel = Math.max(1, block.offsetHeight - stick.offsetHeight);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  const raw = spanRange(-block.getBoundingClientRect().top + pin, 0, travel);
  const leadIn = easeInOut(spanRange(raw, 0.06, 0.28));
  const nextIn = easeInOut(spanRange(raw, 0.32, 0.54));
  const rowIn = easeInOut(spanRange(raw, 0.6, 0.82));
  lead.style.opacity = leadIn.toFixed(3);
  lead.style.transform = `translateY(${((1 - leadIn) * 48).toFixed(1)}px)`;
  next.style.opacity = nextIn.toFixed(3);
  next.style.transform = `translateY(${((1 - nextIn) * 48).toFixed(1)}px)`;
  row.style.opacity = rowIn.toFixed(3);
  row.style.transform = `translateY(${((1 - rowIn) * 64).toFixed(1)}px)`;
}

function placeFallArticle(section) {
  const article = section.querySelector('.fall-article');
  if (!article) return;
  const screen = window.innerHeight;
  const stack = article.querySelector('.fall-stack');
  if (stack) {
    const top = stack.getBoundingClientRect().top;
    const lead = stack.querySelector('.fall-lead');
    const answer = stack.querySelector('.fall-answer');
    const why = stack.querySelector('.fall-ask');
    if (lead) markCount(lead.querySelectorAll('.word'), spanRange(screen * 0.78 - top, 0, screen * 0.32));
    if (why) why.style.opacity = spanRange(screen * 0.56 - top, 0, screen * 0.1).toFixed(3);
    if (answer) markCount(answer.querySelectorAll('.word'), spanRange(screen * 0.48 - top, 0, screen * 0.2));
  }
  const draft = article.querySelector('.fall-draft');
  if (draft) {
    const rect = draft.getBoundingClientRect();
    draft.style.opacity = spanRange(screen * 0.9 - rect.top, 0, screen * 0.16).toFixed(3);
  }
  placeFallChange(article);
  placePrototype(article);
  placeProto2(article);
  placeAscii(article);
  placePanic(article);
  placePad(article);
  placeFilm(article);
  placeBook(article);
  placeTile(article);
  placeTreat(article);
  placeReturn(article);
  placeSolder(article);
  const close = article.querySelector('.fall-close');
  if (close) {
    const closeTop = close.getBoundingClientRect().top;
    markCount(close.querySelectorAll('.word'), spanRange(screen * 0.92 - closeTop, 0, screen * 0.2));
  }

  const carousel = article.querySelector('.fall-carousel');
  carousel.style.opacity = spanRange(screen * 0.92 - carousel.getBoundingClientRect().top, 0, screen * 0.14).toFixed(3);
  const stick = article.querySelector('.fall-carousel-stick');
  const view = article.querySelector('.fall-carousel-view');
  const track = article.querySelector('.fall-track');
  const slides = [...track.children];
  const row = article.querySelector('.fall-actions');
  const label = row.querySelector('.fall-action-label');
  const mobileFall = matchMedia('(max-width: 800px)').matches;
  const travel = Math.max(1, carousel.offsetHeight - stick.offsetHeight);
  const pin = mobileFall ? 0 : (parseFloat(getComputedStyle(stick).top) || screen * 0.22);
  const raw = spanRange(-carousel.getBoundingClientRect().top + pin, 0, travel);
  view.style.opacity = spanRange(raw, 0.11, 0.17).toFixed(3);
  const last = slides.length - 1;
  const play = spanRange(raw, 0.11, 0.74);
  const scaled = play * slides.length;
  const index = Math.min(last, Math.floor(Math.min(scaled, last + 0.999)));
  const local = Math.min(1, Math.max(0, scaled - index));
  const slideT = index >= last ? 0 : easeInOut(spanRange(local, 0.86, 1));
  const settle = easeInOut(spanRange(raw, 0.76, 1));
  if (mobileFall) view.style.opacity = (spanRange(raw, 0.11, 0.17) * (1 - settle)).toFixed(3);
  const next = Math.min(last, index + 1);
  const active = slideT < 0.45 ? index : next;
  const shown = slideT > 0.02 ? next : index;
  slides.forEach((slide, slideIndex) => {
    slide.classList.toggle('is-active', slideIndex === active);
    slide.classList.toggle('is-waiting', slideIndex > shown);
    if (slideIndex !== last) slide.style.visibility = '';
    if (mobileFall) {
      const passing = slideIndex === index || slideIndex === next;
      slide.style.opacity = passing ? '' : '0';
    } else {
      slide.style.opacity = '';
    }
  });
  const x = slides[index].offsetLeft * (1 - slideT) + slides[next].offsetLeft * slideT;
  const open = Math.max(slides[index].offsetWidth, slides[active].offsetWidth);
  if (mobileFall) {
    view.style.width = '100%';
    const viewW = view.clientWidth || document.documentElement.clientWidth;
    const fromCenter = (viewW - slides[index].offsetWidth) / 2;
    const toCenter = (viewW - slides[next].offsetWidth) / 2;
    const shift = fromCenter * (1 - slideT) + toCenter * slideT;
    track.style.transform = `translate3d(${(shift - x).toFixed(1)}px, 0, 0)`;
  } else {
    view.style.width = `${Math.ceil(open * 1.2)}px`;
    track.style.transform = `translate3d(${-x}px, 0, 0)`;
  }
  const cancelSlide = slides[last];
  let flyer = article.querySelector('.fall-flyer');
  if (!flyer) {
    flyer = document.createElement('span');
    flyer.className = 'fall-flyer';
    flyer.textContent = 'CANCEL';
    article.appendChild(flyer);
  }
  row.style.opacity = settle.toFixed(3);
  stick.classList.toggle('is-grouped', mobileFall && settle > 0.2);
  if (settle <= 0) {
    flyer.from = null;
    flyer.style.opacity = '0';
    cancelSlide.style.visibility = '';
    label.style.opacity = '0';
  } else {
    if (!flyer.from) {
      const from = cancelSlide.getBoundingClientRect();
      flyer.from = { left: from.left, top: from.top, size: parseFloat(getComputedStyle(cancelSlide).fontSize) };
    }
    cancelSlide.style.visibility = 'hidden';
    const to = label.getBoundingClientRect();
    const toSize = parseFloat(getComputedStyle(row).fontSize) || flyer.from.size;
    const left = flyer.from.left + (to.left - flyer.from.left) * settle;
    const top = flyer.from.top + (to.top - flyer.from.top) * settle;
    flyer.style.opacity = settle > 0.985 ? '0' : '1';
    flyer.style.left = `${left}px`;
    flyer.style.top = `${top}px`;
    flyer.style.fontSize = `${flyer.from.size + (toSize - flyer.from.size) * settle}px`;
    flyer.style.letterSpacing = `${-0.045 + 0.085 * settle}em`;
    label.style.opacity = settle > 0.985 ? '1' : '0';
  }

  article.querySelectorAll('.fall-part').forEach((part) => {
    const rail = part.querySelector('.fall-rail');
    const title = part.querySelector('.fall-chapter.is-settled');
    const hasNext = part.nextElementSibling && part.nextElementSibling.classList.contains('fall-part');
    paintArticleRail(rail, true);
    const partRect = part.getBoundingClientRect();
    const phase = Math.min(1, Math.max(0, -partRect.top) / Math.max(1, part.offsetHeight - screen));
    const now = fallLoopColor(phase * 4);
    const marker = title.querySelector('.fall-title-node');
    const stickyTop = parseFloat(getComputedStyle(title).top) || 0;
    if (marker) {
      const cue = hasNext
        ? part.nextElementSibling.querySelector('.fall-chapter').getBoundingClientRect().top
        : partRect.bottom;
      const light = 1 - easeInOut(spanRange(stickyTop + 8 - cue, -120, 0));
      marker.style.background = `rgb(${now[0]}, ${now[1]}, ${now[2]})`;
      marker.style.opacity = light.toFixed(3);
    }
    const room = partRect.bottom - stickyTop - title.offsetHeight;
    const alive = spanRange(room, 72, screen * 0.45);
    const archive = title.querySelector('.fall-archive');
    if (archive) {
      const fade = (0.6 + 0.4 * alive).toFixed(3);
      title.style.opacity = '1';
      title.querySelector('.fall-kicker').style.opacity = fade;
      title.querySelector('.fall-name').style.opacity = fade;
      const shown = 1 - alive;
      archive.style.opacity = shown.toFixed(3);
      archive.style.pointerEvents = shown > 0.45 ? 'auto' : 'none';
      archive.classList.toggle('is-on', shown > 0.08);
    } else {
      title.style.opacity = (0.6 + 0.4 * alive).toFixed(3);
    }
  });
}

function placeFall(chapter) {
  const body = chapter.querySelector('.chapter-body');
  if (!body) return;
  placeFallArticle(chapter);
}

function updateChapters(now) {
  if (calm) return;
  leadChapters.forEach((chapter) => {
    const rect = chapter.getBoundingClientRect();
    const travel = Math.max(1, chapter.offsetHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, -rect.top / travel));
    const entered = rect.top < window.innerHeight * 0.55 && rect.bottom > window.innerHeight * 0.45;
    if (entered && !chapterIntro.has(chapter)) chapterIntro.set(chapter, now);
    if (rect.bottom < 0 || rect.top > window.innerHeight) chapterIntro.delete(chapter);

    let intro = 0;
    const started = chapterIntro.get(chapter);
    if (started != null) intro = Math.min(1, (now - started) / 1700);
    if (progress > 0.04) intro = 1;

    const letterP = Math.min(1, intro / 0.62);
    const lineElapsed = started == null ? 0 : now - started - LINE_DELAY;
    const lineP = easeInOut(lineElapsed / LINE_MS);
    const shrinkP = spanRange(progress, 0.1, 0.46);
    const wordP = spanRange(progress, 0.46, 0.94);
    const ease = shrinkP * shrinkP * (3 - 2 * shrinkP);

    chapter.style.setProperty('--line', lineP.toFixed(4));
    chapter.style.setProperty('--shrink', ease.toFixed(4));
    paintLine(chapter, lineP);
    markCount(chapter.querySelectorAll('.chapter-title .char'), letterP);
    markCount(chapter.querySelectorAll('.chapter-body .word'), wordP);
  });

  copyChapters.forEach((chapter) => {
    const rect = chapter.getBoundingClientRect();
    const side = chapter.querySelector('.argument-side');
    const shown = Math.max(0, -rect.top - mobileSectionLead(chapter));
    if (!side) {
      markCount(chapter.querySelectorAll('.chapter-body .word'), spanRange(shown, window.innerHeight * 0.1, window.innerHeight * 1.3));
      if (chapter.id === 'fall-semester') placeFall(chapter, shown);
      return;
    }
    if (matchMedia('(max-width: 800px)').matches) {
      const viewH = document.documentElement.clientHeight || window.innerHeight;
      const visible = rect.top < viewH * 0.88 && rect.bottom > viewH * 0.12;
      markCount(chapter.querySelectorAll('.chapter-body .word'), visible ? 1 : 0);
      placeIdeas(chapter, shown);
      return;
    }
    const earlyP = Math.min(1, shown / (window.innerHeight * 2.6));
    markCount(chapter.querySelectorAll('.chapter-body .word'), spanRange(earlyP, 0.04, 0.5));
    const lead = side.querySelector('.argument-lead');
    lead.style.opacity = spanRange(earlyP, 0.52, 0.64).toFixed(3);
    side.querySelectorAll('.argument-point').forEach((point, index) => {
      point.classList.toggle('is-on', earlyP >= 0.66 + index * 0.07);
      point.querySelector('.point-title').classList.toggle('is-on', earlyP >= 0.78 + index * 0.06);
    });
    placeIdeas(chapter, shown);
  });

  placeDirections();
  placeWays();
  placeObjectives();
  placeTimeline();

  const waiting = leadChapters.some((chapter) => {
    const started = chapterIntro.get(chapter);
    return started != null && now - started < LINE_DELAY + LINE_MS + 200;
  }) || updateChapterBreaks(now);
  updateRuler();
  if (waiting) requestAnimationFrame(updateChapters);
  else chapterTicking = false;
}

function explainWords(body) {
  const inner = body.querySelector('.ref-explain-inner') || body;
  return inner._words || [...inner.querySelectorAll('.word')];
}

function visibleExplainSpan(words) {
  let top = Infinity;
  let bottom = -Infinity;
  words.forEach((word) => {
    if (!word.classList.contains('is-on')) return;
    top = Math.min(top, word.offsetTop);
    bottom = Math.max(bottom, word.offsetTop + word.offsetHeight);
  });
  if (!Number.isFinite(top)) return null;
  return { top, bottom, height: bottom - top };
}

function refOffsetY(frame, viewportY) {
  return frame.offsetTop + (viewportY - frame.getBoundingClientRect().top);
}

function stackExplainLines(body, reverse) {
  const inner = body.querySelector('.ref-explain-inner') || body;
  if (inner.dataset.stacked === (reverse ? 'up' : 'down')) return;
  const words = inner._words || [...inner.querySelectorAll('.word')];
  if (!words.length) return;
  inner._words = words;
  words.forEach((word) => {
    word.style.display = 'inline';
  });
  const lines = [];
  let line = [];
  let lineTop = null;
  words.forEach((word) => {
    const top = word.offsetTop;
    if (lineTop == null || Math.abs(top - lineTop) < 3) {
      line.push(word);
      if (lineTop == null) lineTop = top;
    } else {
      lines.push(line);
      line = [word];
      lineTop = top;
    }
  });
  if (line.length) lines.push(line);
  const ordered = reverse ? lines.slice().reverse() : lines;
  inner.textContent = '';
  ordered.forEach((group, lineIndex) => {
    group.forEach((word, wordIndex) => {
      inner.appendChild(word);
      if (wordIndex < group.length - 1) inner.appendChild(document.createTextNode(' '));
    });
    if (lineIndex < ordered.length - 1) inner.appendChild(document.createElement('br'));
  });
  inner.dataset.stacked = reverse ? 'up' : 'down';
}

function updateRefs() {
  const section = document.getElementById('references');
  if (!section || calm) return;
  const rect = section.getBoundingClientRect();
  const screen = window.innerHeight;
  const shown = Math.max(0, -rect.top - mobileSectionLead(section));
  const early = screen * 3.8;
  const lift = easeInOut(spanRange(shown, early * 0.04, early * 0.2));
  const explainP = spanRange(shown, early * 0.24, early * 0.9);
  section.style.setProperty('--lift', lift.toFixed(4));
  const exitStart = early * 0.94;
  const exit = easeInOut(spanRange(shown, exitStart, exitStart + screen * 0.55));
  section.style.setProperty('--exit', exit.toFixed(4));
  section.dataset.refsHold = exit > 0.85 ? '1' : '0';
  const bridgeStart = exitStart + screen * 0.32;
  const bridgeOut = easeInOut(spanRange(shown, bridgeStart + screen * 1.15, bridgeStart + screen * 1.55));
  const bridgeIn = spanRange(shown, bridgeStart - screen * 0.04, bridgeStart + screen * 0.1);
  section.style.setProperty('--bridge', (bridgeIn * (1 - bridgeOut)).toFixed(4));
  section.style.setProperty('--bridge-out', bridgeOut.toFixed(4));
  markCount(section.querySelectorAll('.refs-bridge .word'), spanRange(shown, bridgeStart, bridgeStart + screen * 1.05));
  const bookStart = bridgeStart + screen * 1.68;
  const mobileBook = matchMedia('(max-width: 800px)').matches;
  const bookIn = mobileBook
    ? easeInOut(spanRange(shown, bookStart, bookStart + screen * 0.42))
    : 1;
  const bookShrink = mobileBook
    ? easeInOut(spanRange(shown, bookStart + screen * 0.78, bookStart + screen * 1.42))
    : 1;
  const bookCopy = mobileBook
    ? easeInOut(spanRange(shown, bookStart + screen * 1.38, bookStart + screen * 1.56))
    : 1;
  section.style.setProperty('--book-in', bookIn.toFixed(4));
  section.style.setProperty('--book-shrink', bookShrink.toFixed(4));
  section.style.setProperty('--book-copy', bookCopy.toFixed(4));
  const textLead = mobileBook ? screen * 1.6 : screen * 0.34;
  [
    '.refs-book-cover',
    '.refs-book-title',
    '.refs-book-by',
    '.refs-book-explore',
    '.refs-book-explore-desc',
    '.refs-book-idea',
    '.refs-book-idea-desc',
  ].forEach((selector, index) => {
    const el = section.querySelector(selector);
    if (!el) return;
    const start = index === 0 ? bookStart : bookStart + textLead + screen * 0.34 * (index - 1);
    const duration = selector.endsWith('desc') ? 0.18 : 0.1;
    const pop = easeInOut(spanRange(shown, start, start + screen * duration));
    el.style.setProperty('--pop', pop.toFixed(4));
  });
  const copyStart = bookStart + screen * (mobileBook ? 3.85 : 2.6);
  const copyOut = easeInOut(spanRange(shown, copyStart, copyStart + screen * 0.42));
  section.style.setProperty('--copy-out', copyOut.toFixed(4));
  const turnStart = copyStart + screen * 0.2;
  section.style.setProperty('--turn', spanRange(shown, turnStart, turnStart + screen * 0.12).toFixed(4));
  markCount(section.querySelectorAll('.refs-turn .word'), spanRange(shown, turnStart, turnStart + screen * 1.05));
  const stackedRefs = matchMedia('(max-width: 800px)').matches;
  section.querySelectorAll('.ref-explain').forEach((body, index) => {
    const frame = body.parentElement.querySelector('.ref-frame');
    const frameTop = frame.offsetTop;
    const frameHeight = frame.offsetHeight;
    const rise = easeInOut(spanRange(explainP, 0.14, 1));
    if (stackedRefs) {
      const inner = body.querySelector('.ref-explain-inner');
      if (inner) {
        inner.style.fontSize = '';
        inner.style.lineHeight = '';
        inner.style.transform = 'none';
      }
      stackExplainLines(body, index === 0);
      const words = explainWords(body);
      const reveal = spanRange(explainP, 0, 0.72);
      markCount(words, reveal);
      const textHeight = (inner || body).offsetHeight;
      const gap = 14;
      const fromTop = index === 0;
      const span = visibleExplainSpan(words);
      const viewH = document.documentElement.clientHeight;
      const readableTop = refOffsetY(frame, 68);
      const readableBottom = refOffsetY(frame, viewH - 36);
      const holdTop = (() => {
        if (!span) return fromTop ? frameTop - gap : frameTop + frameHeight + gap;
        if (fromTop) {
          const fitTop = frameTop - gap - span.bottom;
          const newestLimit = readableTop - span.top;
          return Math.max(fitTop, newestLimit);
        }
        const fitTop = frameTop + frameHeight + gap - span.top;
        const newestLimit = readableBottom - span.bottom;
        return Math.min(fitTop, newestLimit);
      })();
      const endTop = fromTop ? frameTop + frameHeight + gap : frameTop - textHeight - gap;
      const after = reveal >= 1 ? easeInOut(spanRange(explainP, 0.72, 1)) : 0;
      const textTop = holdTop + (endTop - holdTop) * after;
      const clipTop = fromTop ? Math.min(readableTop - 8, textTop - 8) : frameTop;
      const clipBottom = fromTop ? frameTop + frameHeight : Math.max(readableBottom + 8, frameTop + frameHeight + textHeight + 36);
      body.style.transform = 'none';
      body.style.overflow = 'hidden';
      body.style.top = `${clipTop}px`;
      body.style.height = `${Math.max(0, clipBottom - clipTop)}px`;
      if (inner) inner.style.transform = `translate3d(0, ${(textTop - clipTop).toFixed(1)}px, 0)`;
      return;
    }
    markCount(body.querySelectorAll('.word'), spanRange(explainP, 0, 0.72));
    const textHeight = body.offsetHeight;
    const endShift = frameHeight / 2 + textHeight / 2;
    const y = 18 * (1 - rise) - endShift * rise;
    body.style.top = `${frameTop + frameHeight}px`;
    body.style.transform = `translate3d(0, ${y}px, 0)`;
  });
}

function placeDirections() {
  const section = document.getElementById('directions');
  if (!section) return;
  section.querySelectorAll('.direct, .direct-next').forEach((block) => {
    const stick = block.querySelector('.direct-stick');
    const line = stick.querySelector('.direct-line, .direct-body');
    const travel = Math.max(1, block.offsetHeight - stick.offsetHeight);
    const pin = parseFloat(getComputedStyle(stick).top) || 0;
    const raw = spanRange(-block.getBoundingClientRect().top + pin, 0, travel);
    const rise = easeInOut(spanRange(raw, 0.12, 0.42));
    line.style.opacity = rise.toFixed(3);
    line.style.transform = `translateY(${((1 - rise) * 52).toFixed(1)}px)`;
  });
}

function placeObjectives() {
  const section = document.getElementById('objectives');
  if (!section || calm) return;
  const stick = section.querySelector('.objectives-stick');
  const copy = section.querySelector('.objectives-copy');
  if (!stick || !copy) return;
  const screen = window.innerHeight;
  const breakLead = mobileSectionLead(section);
  const travel = Math.max(1, section.offsetHeight - breakLead - screen);
  const shown = spanRange(-section.getBoundingClientRect().top - breakLead + screen * 0.2, 0, travel);
  markCount(copy.querySelectorAll('.objectives-open .word'), spanRange(shown, 0.02, 0.24));

  const room = Math.max(1, stick.clientHeight - copy.offsetTop - 36);
  let shift = 0;
  const revealInto = (node, pop) => {
    const need = Math.max(0, node.offsetTop + node.offsetHeight + 12 - room);
    shift = Math.max(shift, need * pop);
  };

  const lead = copy.querySelector('.objectives-lead');
  const leadP = easeInOut(spanRange(shown, 0.28, 0.38));
  if (lead) {
    lead.style.opacity = leadP.toFixed(3);
    revealInto(lead, leadP);
  }

  [...copy.querySelectorAll('.objectives-aims li')].forEach((item, index) => {
    const start = 0.42 + index * 0.07;
    const pop = easeInOut(spanRange(shown, start, start + 0.06));
    item.style.opacity = pop.toFixed(3);
    revealInto(item, pop);
  });

  const close = copy.querySelector('.objectives-close');
  const closeP = spanRange(shown, 0.8, 0.96);
  if (close) {
    markCount(close.querySelectorAll('.word'), closeP);
    revealInto(close, easeInOut(closeP));
  }
  copy.style.transform = `translateY(${(-shift).toFixed(1)}px)`;
}

document.querySelectorAll('#objectives .objectives-open, #objectives .objectives-close').forEach((node) => {
  if (!node.querySelector('a')) splitWords(node);
});

function placeWays() {
  const plays = [...document.querySelectorAll('.ways-play')];
  if (!plays.length) return;
  const block = plays[0];
  const stick = block.querySelector('.ways-stick');
  const travel = Math.max(1, block.offsetHeight - stick.offsetHeight);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  const raw = spanRange(-block.getBoundingClientRect().top + pin, 0, travel);
  const shrink = easeInOut(spanRange(raw, 0.1, 0.52));
  const join = shrink >= 1 ? easeInOut(spanRange(raw, 0.56, 0.7)) : 0;
  const dash = join >= 1 ? easeInOut(spanRange(raw, 0.72, 0.84)) : 0;
  const shown = easeInOut(spanRange(raw, 0.84, 0.96));
  const model = document.getElementById('ways-model');
  if (shown > 0.06 && model) {
    if (model.waysLoad) model.waysLoad();
    if (model.waysWake) model.waysWake();
  }
  plays.forEach((play) => {
    const headStick = play.querySelector('.ways-stick');
    const head = headStick.querySelector('.ways-head');
    const name = head.querySelector('.ways-name');
    headStick.style.setProperty('--s', shrink.toFixed(4));
    if (shrink < 1) {
      head.classList.remove('is-inline');
      delete head.dataset.flip;
      name.textContent = name.dataset.open;
      name.style.transform = 'none';
      head.style.setProperty('--dash-p', '0');
      return;
    }
    name.textContent = dash > 0.04 ? name.dataset.shut : name.dataset.open;
    if (head.dataset.flip !== '1') {
      head.classList.remove('is-inline');
      const before = name.getBoundingClientRect();
      head.classList.add('is-inline');
      const after = name.getBoundingClientRect();
      head._dx = before.left - after.left;
      head._dy = before.top - after.top;
      head.dataset.flip = '1';
    } else {
      head.classList.add('is-inline');
    }
    const slide = 1 - join;
    name.style.transform = `translate(${(head._dx * slide).toFixed(2)}px, ${(head._dy * slide).toFixed(2)}px)`;
    head.style.setProperty('--dash-p', dash.toFixed(4));
  });
  const mediaBlocks = [...document.querySelectorAll('.ways-media')];
  if (mediaBlocks.length) {
    const mediaRaw = waysBeat(mediaBlocks[0]);
    const rise = easeInOut(spanRange(mediaRaw, 0.16, 0.5));
    mediaBlocks.forEach((block) => {
      const frame = block.querySelector('.ways-film, .ways-stage');
      if (!frame) return;
      frame.style.opacity = rise.toFixed(3);
      frame.style.transform = `translateY(${((1 - rise) * 40).toFixed(1)}px)`;
      const caption = block.querySelector('.ways-kicker');
      if (caption) {
        caption.style.opacity = rise.toFixed(3);
        caption.style.transform = `translateY(${((1 - rise) * 40).toFixed(1)}px)`;
      }
      if (rise > 0.04 && frame.classList.contains('ways-stage') && model && model.waysDraw) {
        const rect = frame.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < window.innerHeight) model.waysDraw();
      }
    });
  }
  const pointBlocks = [...document.querySelectorAll('.ways-points')];
  if (pointBlocks.length) {
    const pointRaw = waysBeat(pointBlocks[0]);
    const kickerP = easeInOut(spanRange(pointRaw, 0.04, 0.16));
    pointBlocks.forEach((block) => {
      const kicker = block.querySelector('.ways-kicker');
      if (kicker) {
        kicker.style.opacity = kickerP.toFixed(3);
        kicker.style.transform = `translateY(${((1 - kickerP) * 18).toFixed(1)}px)`;
      }
      [...block.querySelectorAll('.ways-item')].forEach((item, index) => {
        const start = 0.2 + index * 0.12;
        const pop = easeInOut(spanRange(pointRaw, start, start + 0.1));
        item.style.opacity = pop.toFixed(3);
        item.style.transform = `translateY(${((1 - pop) * 18).toFixed(1)}px)`;
        item.classList.toggle('is-on', pop > 0.72);
      });
    });
  }
}

function waysBeat(block) {
  const stick = block.querySelector('.ways-stick, .ways-media-stick, .ways-points-stick');
  const travel = Math.max(1, block.offsetHeight - stick.offsetHeight);
  const pin = parseFloat(getComputedStyle(stick).top) || 0;
  return spanRange(-block.getBoundingClientRect().top + pin, 0, travel);
}

function setupWays() {
  document.querySelectorAll('.ways-mark').forEach((mark) => {
    const text = mark.textContent;
    mark.textContent = '';
    for (let copy = 0; copy < 5; copy += 1) {
      const echo = document.createElement('span');
      echo.className = 'echo';
      echo.setAttribute('aria-hidden', 'true');
      echo.textContent = text;
      mark.appendChild(echo);
    }
    const label = document.createElement('span');
    label.className = 'ways-mark-label';
    label.textContent = text;
    mark.appendChild(label);
  });

  const canvas = document.getElementById('ways-model');
  const stage = canvas && canvas.parentElement;
  if (!canvas || !stage) return;
  function pinCanvas() {
    const style = canvas.style;
    style.position = 'absolute';
    style.inset = '0';
    style.width = '100%';
    style.height = '100%';
    style.zIndex = '1';
    style.display = 'block';
  }
  pinCanvas();

  const GL_OPTS = {
    antialias: true,
    alpha: false,
    depth: true,
    stencil: false,
    preserveDrawingBuffer: true,
    failIfMajorPerformanceCaveat: false
  };
  let gl = null;
  let program = null;
  let uMvp = null;
  let uModel = null;
  let posBuf = null;
  let nrmBuf = null;
  let built = false;
  let shaderFailed = false;

  const vert = `
attribute vec3 aPos, aNrm;
uniform mat4 uMvp, uModel;
varying vec3 vN;
void main() {
  vN = mat3(uModel) * aNrm;
  gl_Position = uMvp * vec4(aPos, 1.0);
}`;
  const frag = `
precision mediump float;
varying vec3 vN;
void main() {
  vec3 n = normalize(vN);
  vec3 light = normalize(vec3(0.35, 0.8, 0.45));
  float lambert = abs(dot(n, light));
  float fill = abs(dot(n, normalize(vec3(-0.55, 0.25, 0.35))));
  vec3 base = vec3(0.9, 0.88, 0.84);
  vec3 col = base * (0.55 + lambert * 0.5 + fill * 0.22);
  gl_FragColor = vec4(col, 1.0);
}`;
  let count = 0;
  let yaw = 0.6;
  let pitch = 0.88;
  let dist = 3.5;
  let drag = null;
  let held = false;
  let userMoved = false;
  const pointers = new Map();
  let pinch = null;
  let running = false;
  let geometry = null;
  let framed = false;
  let started = false;
  let nextTry = 0;
  let contextTries = 0;

  function mark(state, error) {
    stage.dataset.model = state;
    canvas.dataset.model = state;
    if (error) canvas.dataset.loadError = String(error).slice(0, 180);
    else if (state === 'ready') delete canvas.dataset.loadError;
  }

  function stageSized() {
    return stage.clientWidth >= 2 && stage.clientHeight >= 2;
  }

  function isOnScreen() {
    const rect = stage.getBoundingClientRect();
    const opacity = stage.style.opacity === '' ? parseFloat(getComputedStyle(stage).opacity) : parseFloat(stage.style.opacity);
    if (opacity < 0.04) return false;
    return rect.bottom > 0 && rect.top < window.innerHeight && rect.width > 2 && rect.height > 2;
  }

  function buildProgram() {
    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        mark('error', gl.getShaderInfoLog(shader) || 'shader');
        return null;
      }
      return shader;
    }
    const vs = compile(gl.VERTEX_SHADER, vert);
    const fs = compile(gl.FRAGMENT_SHADER, frag);
    if (!vs || !fs) {
      shaderFailed = true;
      return false;
    }
    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, 'aPos');
    gl.bindAttribLocation(program, 1, 'aNrm');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      mark('error', gl.getProgramInfoLog(program) || 'link');
      shaderFailed = true;
      return false;
    }
    uMvp = gl.getUniformLocation(program, 'uMvp');
    uModel = gl.getUniformLocation(program, 'uModel');
    posBuf = gl.createBuffer();
    nrmBuf = gl.createBuffer();
    gl.disable(gl.CULL_FACE);
    built = true;
    return true;
  }

  function ensureContext() {
    pinCanvas();
    if (!stageSized() || shaderFailed) return false;
    if (!gl || gl.isContextLost()) {
      gl = canvas.getContext('webgl', GL_OPTS) || canvas.getContext('experimental-webgl', GL_OPTS);
      built = false;
    }
    if (!gl || gl.isContextLost()) {
      contextTries += 1;
      mark('error', 'no-webgl');
      if (contextTries < 12) {
        requestAnimationFrame(() => {
          if (ensureContext() && geometry) uploadGeometry();
        });
      }
      return false;
    }
    if (!built && !buildProgram()) return false;
    return true;
  }

  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c += 1) {
      for (let r = 0; r < 4; r += 1) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return o;
  }

  function paint(step) {
    if (!ensureContext()) return;
    if (geometry && geometry.count && count !== geometry.count) {
      uploadGeometry();
      return;
    }
    pinCanvas();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(2, Math.round(stage.clientWidth * dpr));
    const height = Math.max(2, Math.round(stage.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const bw = gl.drawingBufferWidth;
    const bh = gl.drawingBufferHeight;
    if (bw < 2 || bh < 2) return;
    if (step && !userMoved) yaw += 0.003;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cx = Math.cos(pitch);
    const sx = Math.sin(pitch);
    const model = new Float32Array([
      cy, sx * sy, cx * sy, 0,
      0, cx, -sx, 0,
      -sy, sx * cy, cx * cy, 0,
      0, 0, 0, 1
    ]);
    const aspect = bw / bh;
    const f = 1 / Math.tan(0.45);
    const near = 0.1;
    const far = 20;
    const proj = new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) / (near - far), -1,
      0, 0, (2 * far * near) / (near - far), 0
    ]);
    const view = new Float32Array([
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      0, -0.02, -dist, 1
    ]);
    gl.viewport(0, 0, bw, bh);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.078, 0.075, 0.11, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!count) return;
    gl.useProgram(program);
    gl.uniformMatrix4fv(uModel, false, model);
    gl.uniformMatrix4fv(uMvp, false, mul(proj, mul(view, model)));
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, nrmBuf);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, count);
    if (canvas.dataset.model !== 'ready') mark('ready');
    if (!framed && !userMoved && stage.clientWidth > 100) frameShot();
  }

  function frameShot() {
    framed = true;
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    if (w < 20 || h < 20) {
      framed = false;
      return;
    }
    const pix = new Uint8Array(4);
    const sumAt = (x, y) => {
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pix);
      return pix[0] + pix[1] + pix[2];
    };
    const center = sumAt((w / 2) | 0, (h / 2) | 0);
    const edge = sumAt(3, 3) + sumAt(w - 4, 3) + sumAt(3, h - 4) + sumAt(w - 4, h - 4);
    if (center > 280 && edge < 520) return;
    if (center <= 280) pitch = 0.98;
    dist = Math.min(5.6, dist + 0.8);
    paint(false);
  }

  function frame() {
    if (!isOnScreen()) {
      running = false;
      return;
    }
    paint(!calm && !held);
    requestAnimationFrame(frame);
  }

  function wake() {
    if (running || !isOnScreen()) return;
    running = true;
    requestAnimationFrame(frame);
  }

  function present() {
    loadModel();
    if (!stageSized()) return;
    paint(false);
    wake();
  }

  function clampPitch(value) {
    return Math.max(-3.05, Math.min(3.05, value));
  }

  function setDist(next) {
    dist = Math.min(7.2, Math.max(1.55, next));
    userMoved = true;
    paint(false);
    wake();
  }

  function pointerGap() {
    const points = [...pointers.values()];
    if (points.length < 2) return 0;
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  }

  canvas.addEventListener('pointerdown', (event) => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* drag still tracks on the canvas */ }
    if (pointers.size >= 2) {
      drag = null;
      held = true;
      pinch = { gap: pointerGap(), dist };
      stage.classList.add('is-dragging');
      present();
      return;
    }
    held = true;
    userMoved = true;
    drag = { x: event.clientX, y: event.clientY, yaw, pitch };
    stage.classList.add('is-dragging');
    present();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pointers.has(event.pointerId)) {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    if (pinch && pointers.size >= 2) {
      const gap = pointerGap();
      if (pinch.gap > 8 && gap > 8) setDist(pinch.dist * (pinch.gap / gap));
      return;
    }
    if (!drag) return;
    yaw = drag.yaw + (event.clientX - drag.x) * 0.01;
    pitch = clampPitch(drag.pitch + (event.clientY - drag.y) * 0.01);
    paint(false);
  });
  const release = (event) => {
    if (event && event.pointerId != null) pointers.delete(event.pointerId);
    if (pointers.size >= 2) {
      pinch = { gap: pointerGap(), dist };
      return;
    }
    pinch = null;
    if (pointers.size === 1) {
      const only = [...pointers.values()][0];
      drag = { x: only.x, y: only.y, yaw, pitch };
      held = true;
      return;
    }
    held = false;
    drag = null;
    stage.classList.remove('is-dragging');
    paint(false);
    wake();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    setDist(dist * Math.exp(delta * 0.0016));
  }, { passive: false });
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    running = false;
    built = false;
    count = 0;
    mark('error', 'context-lost');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    built = false;
    shaderFailed = false;
    framed = false;
    if (ensureContext()) uploadGeometry();
  });
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', present);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') present();
  });

  function uploadGeometry() {
    if (!geometry || !geometry.count || !ensureContext()) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, geometry.positions, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, nrmBuf);
    gl.bufferData(gl.ARRAY_BUFFER, geometry.normals, gl.STATIC_DRAW);
    count = geometry.count;
    canvas.dataset.tris = String(count);
    paint(false);
    wake();
  }

  function loadModel() {
    if (started || performance.now() < nextTry) return;
    if (location.protocol === 'file:') {
      started = true;
      mark('error', 'file-protocol');
      return;
    }
    started = true;
    mark('loading');
    fetch('media/finalrender.obj')
      .then((response) => {
        if (!response.ok) throw new Error('http-' + response.status);
        return response.text();
      })
      .then((text) => {
        const verts = [];
        const faces = [];
        text.split('\n').forEach((line) => {
          if (line.startsWith('v ')) {
            const part = line.trim().split(/\s+/);
            verts.push(+part[1], +part[2], +part[3]);
          } else if (line.startsWith('f ')) {
            const vCount = verts.length / 3;
            const ids = line.trim().split(/\s+/).slice(1).map((tok) => {
              const raw = tok.split('/')[0];
              if (!raw) return NaN;
              const num = parseInt(raw, 10);
              if (Number.isNaN(num)) return NaN;
              return num < 0 ? vCount + num : num - 1;
            }).filter((idx) => idx >= 0 && idx < vCount);
            if (ids.length < 3) return;
            for (let i = 1; i < ids.length - 1; i += 1) faces.push(ids[0], ids[i], ids[i + 1]);
          }
        });
        if (!verts.length || !faces.length) {
          mark('error', 'empty');
          return;
        }
        let minX = Infinity;
        let minY = Infinity;
        let minZ = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        let maxZ = -Infinity;
        for (let i = 0; i < verts.length; i += 3) {
          minX = Math.min(minX, verts[i]);
          maxX = Math.max(maxX, verts[i]);
          minY = Math.min(minY, verts[i + 1]);
          maxY = Math.max(maxY, verts[i + 1]);
          minZ = Math.min(minZ, verts[i + 2]);
          maxZ = Math.max(maxZ, verts[i + 2]);
        }
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const cz = (minZ + maxZ) / 2;
        const radius = Math.max(maxX - minX, maxY - minY, maxZ - minZ) / 2 || 1;
        const positions = new Float32Array(faces.length * 3);
        const normals = new Float32Array(faces.length * 3);
        for (let i = 0; i < faces.length; i += 3) {
          const ai = faces[i] * 3;
          const bi = faces[i + 1] * 3;
          const ci = faces[i + 2] * 3;
          const ax = (verts[ai] - cx) / radius;
          const ay = (verts[ai + 1] - cy) / radius;
          const az = (verts[ai + 2] - cz) / radius;
          const bx = (verts[bi] - cx) / radius;
          const by = (verts[bi + 1] - cy) / radius;
          const bz = (verts[bi + 2] - cz) / radius;
          const cxp = (verts[ci] - cx) / radius;
          const cyp = (verts[ci + 1] - cy) / radius;
          const czp = (verts[ci + 2] - cz) / radius;
          const nx = (by - ay) * (czp - az) - (bz - az) * (cyp - ay);
          const ny = (bz - az) * (cxp - ax) - (bx - ax) * (czp - az);
          const nz = (bx - ax) * (cyp - ay) - (by - ay) * (cxp - ax);
          const len = Math.hypot(nx, ny, nz) || 1;
          const tri = [ax, ay, az, bx, by, bz, cxp, cyp, czp];
          positions.set(tri, i * 3);
          for (let v = 0; v < 3; v += 1) {
            normals[i * 3 + v * 3] = nx / len;
            normals[i * 3 + v * 3 + 1] = ny / len;
            normals[i * 3 + v * 3 + 2] = nz / len;
          }
        }
        geometry = { positions, normals, count: faces.length };
        uploadGeometry();
      })
      .catch((error) => {
        started = false;
        nextTry = performance.now() + 1200;
        mark('error', error && error.message ? error.message : 'fetch');
      });
  }

  canvas.waysLoad = loadModel;
  canvas.waysWake = wake;
  canvas.waysDraw = present;

  const directions = document.getElementById('directions');
  if (directions && 'IntersectionObserver' in window) {
    const near = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadModel();
    }, { rootMargin: '120% 0px' });
    near.observe(directions);
    const visible = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) present();
    }, { threshold: [0, 0.05, 0.25] });
    visible.observe(stage);
  } else {
    loadModel();
  }
  if ('ResizeObserver' in window) {
    const resize = new ResizeObserver(() => {
      if (!stageSized()) return;
      paint(false);
      wake();
    });
    resize.observe(stage);
  }
  requestAnimationFrame(() => {
    if (!stageSized()) return;
    paint(false);
    wake();
  });
}

let timelineBuilt = false;

const TIMELINE_PHASE_COUNTS = [3, 3, 3, 4, 4, 5];

const TIMELINE_SPEC = {
  calendarHold: 1.05,
  morph: 1.35,
  settle: 0.55,
  line: 1.15,
  perWeek: 0.5,
  hold: 0.32,
  handoff: 0.85,
  tail: 0.35,
};

let timelineOpenWeek = null;
let morphDeltas = null;
let morphWidth = 0;

const TIMELINE_PHASE_COLOR = {
  1: '#FF0000',
  2: '#F2C90C',
  3: '#0F11FF',
  4: '#00DF7F',
  5: '#A90CF2',
  6: '#9C9C9C',
};

function timelineUnits(spec) {
  const weeks = TIMELINE_PHASE_COUNTS.reduce((sum, count) => sum + count, 0);
  return spec.calendarHold + spec.morph + spec.settle + spec.line
    + spec.perWeek * weeks
    + spec.hold * TIMELINE_PHASE_COUNTS.length
    + spec.handoff * (TIMELINE_PHASE_COUNTS.length - 1)
    + spec.tail;
}

function timelinePhaseSpans(spec) {
  let cursor = spec.calendarHold + spec.morph + spec.settle + spec.line;
  let week = 1;
  return TIMELINE_PHASE_COUNTS.map((count, index) => {
    const start = cursor;
    const weeksEnd = start + count * spec.perWeek;
    const holdEnd = weeksEnd + spec.hold;
    const end = holdEnd + (index < TIMELINE_PHASE_COUNTS.length - 1 ? spec.handoff : 0);
    const span = { phase: index + 1, count, start, weeksEnd, holdEnd, end, firstWeek: week };
    week += count;
    cursor = end;
    return span;
  });
}

function timelineLight(phase) {
  return phase === 2 || phase === 4 || phase === 6;
}

function ensureMorphDeltas(stick) {
  if (morphDeltas && morphWidth === stick.clientWidth) return morphDeltas;
  const board = stick.querySelector('.timeline-board');
  const phases = [...stick.querySelectorAll('.timeline-track .phase')];
  const bars = [...stick.querySelectorAll('.cal-bar')];
  if (phases.length !== bars.length || !phases.length) return morphDeltas || [];
  const previous = board ? board.style.transform : '';
  if (board) board.style.transform = 'none';
  phases.forEach((node) => { node.style.transform = ''; });
  bars.forEach((bar) => { bar.style.transform = ''; });
  const sample = phases[0].querySelector('.phase-mark').getBoundingClientRect();
  if (sample.width < 1) {
    if (board) board.style.transform = previous;
    return morphDeltas || [];
  }
  morphDeltas = phases.map((node, index) => {
    const mark = node.querySelector('.phase-mark').getBoundingClientRect();
    const rect = bars[index].getBoundingClientRect();
    return {
      phase: node,
      bar: bars[index],
      dx: (rect.left + rect.width / 2) - (mark.left + mark.width / 2),
      dy: (rect.top + rect.height / 2) - (mark.top + mark.height / 2),
    };
  });
  morphWidth = stick.clientWidth;
  if (board) board.style.transform = previous;
  return morphDeltas;
}

function closeTimelineCard() {
  timelineOpenWeek = null;
  const sheet = document.querySelector('#timeline .timeline-weeks');
  if (!sheet) return;
  sheet.classList.remove('is-open');
  sheet.setAttribute('aria-hidden', 'true');
  sheet.querySelectorAll('.week').forEach((node) => node.classList.remove('is-open'));
  document.querySelectorAll('#timeline .band-week').forEach((button) => {
    button.classList.remove('is-open');
    button.setAttribute('aria-expanded', 'false');
  });
}

function openTimelineCard(num) {
  const sheet = document.querySelector('#timeline .timeline-weeks');
  const week = sheet && sheet.querySelector(`.week[data-week="${num}"]`);
  if (!sheet || !week) return;
  timelineOpenWeek = String(num);
  sheet.classList.add('is-open');
  sheet.setAttribute('aria-hidden', 'false');
  sheet.querySelectorAll('.week').forEach((node) => {
    node.classList.toggle('is-open', node.dataset.week === timelineOpenWeek);
  });
  document.querySelectorAll('#timeline .band-week').forEach((button) => {
    const on = button.dataset.week === timelineOpenWeek;
    button.classList.toggle('is-open', on);
    button.setAttribute('aria-expanded', on ? 'true' : 'false');
  });
}

function toggleTimelineCard(num) {
  if (timelineOpenWeek === String(num)) closeTimelineCard();
  else openTimelineCard(num);
}

function buildTimelineBullets() {
  const track = document.querySelector('#timeline .timeline-band-track');
  if (!track || track.childElementCount) return;
  const rows = new Map();
  document.querySelectorAll('#timeline .timeline-weeks .week').forEach((week) => {
    const phase = week.dataset.phase;
    let row = rows.get(phase);
    if (!row) {
      row = document.createElement('div');
      row.className = 'timeline-band-phase';
      row.dataset.phase = phase;
      row.hidden = true;
      track.append(row);
      rows.set(phase, row);
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'band-week';
    button.dataset.week = week.dataset.week;
    button.dataset.phase = week.dataset.phase;
    button.setAttribute('aria-expanded', 'false');
    const title = document.createElement('span');
    title.className = 'band-week-title';
    title.textContent = week.querySelector('.week-title').textContent;
    button.append(title);
    week.querySelectorAll('.week-group').forEach((group) => {
      const name = group.querySelector('.week-group-name');
      if (name) {
        const label = document.createElement('span');
        label.className = 'band-week-group';
        label.textContent = name.textContent;
        button.append(label);
      }
      const tasks = document.createElement('ul');
      group.querySelectorAll('.week-task').forEach((task) => {
        const entry = document.createElement('li');
        entry.textContent = task.textContent;
        tasks.append(entry);
      });
      button.append(tasks);
    });
    const outcome = week.querySelector('.week-outcome');
    if (outcome && outcome.textContent.trim()) {
      const line = document.createElement('span');
      line.className = 'band-week-outcome';
      line.textContent = `Objective / Outcome: ${outcome.textContent.trim()}`;
      button.append(line);
    }
    const milestone = week.querySelector('.week-milestone');
    if (milestone) {
      const note = document.createElement('span');
      note.className = 'band-week-mile';
      const label = milestone.querySelector('.week-label');
      const rest = milestone.textContent.replace(label ? label.textContent : '', '').trim();
      note.textContent = `Milestone · ${rest}`;
      button.append(note);
    }
    button.addEventListener('click', () => toggleTimelineCard(week.dataset.week));
    row.append(button);
  });
  const close = document.querySelector('#timeline .week-close');
  if (close && !close.dataset.bound) {
    close.dataset.bound = 'true';
    close.addEventListener('click', closeTimelineCard);
  }
  if (!buildTimelineBullets.bound) {
    buildTimelineBullets.bound = true;
    addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeTimelineCard();
    });
  }
}

function timelinePhaseForWeek(index) {
  const week = index + 1;
  if (week <= 3) return 1;
  if (week <= 6) return 2;
  if (week <= 9) return 3;
  if (week <= 13) return 4;
  if (week <= 17) return 5;
  return 6;
}

function timelineWeekShift(weekU, spec) {
  const maxIndex = spec.weekCount - 1;
  if (weekU <= 0) return 0;
  const raw = weekU / spec.perWeek;
  const index = Math.min(maxIndex, Math.floor(raw));
  if (index >= maxIndex) return maxIndex;
  const local = raw - index;
  return index + easeInOut(spanRange(local, 0.78, 0.98));
}

function timelineWeekCenters() {
  const start = new Date(2026, 11, 20).getTime();
  const end = new Date(2027, 0, 3).getTime();
  const week = 7 * 24 * 60 * 60 * 1000;
  const span = end - start;
  const centers = [];
  for (let time = start; time < end; time += week) {
    centers.push((time + week / 2 - start) / span);
  }
  return centers;
}

function buildTimeline() {
  if (timelineBuilt) return;
  buildTimelineBullets();
  const ruler = document.querySelector('#timeline .timeline-ruler');
  const weekline = document.querySelector('#timeline .timeline-weekline');
  if (!ruler || !weekline) return;
  const count = 40;
  for (let i = 0; i < count; i += 1) {
    const tick = document.createElement('i');
    tick.className = i % 4 === 0 ? 'timeline-tick is-mark' : 'timeline-tick';
    tick.style.left = `${((i + 0.5) / count) * 100}%`;
    ruler.appendChild(tick);
  }
  const centers = timelineWeekCenters();
  centers.forEach((center, index) => {
    const tick = document.createElement('i');
    tick.className = 'timeline-weektick';
    tick.dataset.week = String(index + 1);
    tick.style.left = `${center * 100}%`;
    weekline.appendChild(tick);
  });
  weekline.dataset.count = String(centers.length);
  timelineBuilt = true;
}

function placeTimeline() {
  const section = document.getElementById('timeline');
  if (!section) return;
  buildTimeline();
  const stick = section.querySelector('.timeline-stick');
  const track = section.querySelector('.timeline-track');
  const follow = section.querySelector('.timeline-follow');
  const phase = section.querySelector('.phase[data-phase="1"]');
  const calendar = section.querySelector('.timeline-calendar');
  const board = section.querySelector('.timeline-board');
  const band = section.querySelector('.timeline-band');
  const rows = [...section.querySelectorAll('.timeline-band-phase')];
  if (!stick || !track || !follow || !phase || !calendar || !board || !band) return;

  const reduce = calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) {
    section.classList.add('is-open', 'is-band');
    section.classList.remove('is-hot', 'is-sheet', 'is-weeks');
    section.style.removeProperty('--ground');
    section.style.removeProperty('--ink');
    section.style.setProperty('--board', '1');
    section.style.setProperty('--chrome', '1');
    section.style.setProperty('--band', '1');
    section.style.setProperty('--split', '0');
    section.style.setProperty('--meta', '1');
    section.style.setProperty('--ticks', '1');
    section.style.setProperty('--weeks', '1');
    section.style.setProperty('--line', '#FF0000');
    delete section.dataset.ground;
    board.style.transform = 'none';
    track.style.transform = 'none';
    calendar.style.visibility = '';
    section.querySelectorAll('.phase, .cal-bar').forEach((node) => {
      node.style.transform = '';
      node.style.opacity = '';
    });
    rows.forEach((row) => {
      row.hidden = false;
      row.style.transform = '';
    });
    section.querySelectorAll('.band-week').forEach((button) => {
      button.style.opacity = '1';
      button.style.visibility = 'visible';
    });
    calendar.removeAttribute('aria-hidden');
    board.removeAttribute('aria-hidden');
    band.removeAttribute('aria-hidden');
    const width = Math.max(phase.getBoundingClientRect().width * 3.4, stick.clientWidth * 0.62);
    follow.style.width = `${Math.round(Math.min(width, stick.clientWidth - 24))}px`;
    return;
  }

  const spec = TIMELINE_SPEC;
  const total = timelineUnits(spec);
  const breakLead = mobileSectionLead(section);
  const travel = Math.max(1, section.offsetHeight - breakLead - window.innerHeight);
  const scrolled = Math.min(1, Math.max(0, (-section.getBoundingClientRect().top - breakLead) / travel));
  const u = scrolled * total;
  const spans = timelinePhaseSpans(spec);
  const morphStart = spec.calendarHold;
  const morphEnd = morphStart + spec.morph;
  const settleEnd = morphEnd + spec.settle;
  const lineEnd = settleEnd + spec.line;
  const morphT = easeInOut(spanRange(u, morphStart, morphEnd));
  const settleT = easeInOut(spanRange(u, morphEnd, settleEnd));
  const lineT = spanRange(u, settleEnd, lineEnd);
  const lineGrow = easeInOut(spanRange(lineT, 0, 0.72));
  const ticksP = easeInOut(spanRange(lineT, 0.28, 0.62));
  const weeksP = easeInOut(spanRange(lineT, 0.74, 1));
  const bandP = u >= lineEnd ? 1 : easeInOut(spanRange(lineT, 0.72, 1));
  const lineHot = lineT >= 0.72 || u >= lineEnd;
  const titleIn = morphT >= 1 ? 1 : easeInOut(spanRange(morphT, 0.08, 0.62));
  const chrome = morphT <= 0 ? 1 : 1 - easeInOut(spanRange(morphT, 0.18, 0.82));
  const deltas = ensureMorphDeltas(stick);

  deltas.forEach(({ phase: node, bar, dx, dy }) => {
    if (morphT <= 0 || morphT >= 1) {
      node.style.transform = '';
      node.style.opacity = morphT >= 1 ? '' : '0';
      bar.style.transform = '';
      bar.style.opacity = '';
      return;
    }
    node.style.transform = `translate3d(${(dx * (1 - morphT)).toFixed(2)}px, ${(dy * (1 - morphT)).toFixed(2)}px, 0)`;
    node.style.opacity = titleIn.toFixed(4);
    bar.style.transform = `translate3d(${(-dx * morphT).toFixed(2)}px, ${(-dy * morphT).toFixed(2)}px, 0)`;
    bar.style.opacity = (1 - easeInOut(spanRange(morphT, 0.55, 0.96))).toFixed(4);
  });

  let activeSpan = null;
  if (u >= spans[0].start) {
    activeSpan = spans[spans.length - 1];
    for (let index = 0; index < spans.length; index += 1) {
      if (u < spans[index].end) {
        activeSpan = spans[index];
        break;
      }
    }
  }
  let split = 0;
  let nextPhase = 0;
  if (activeSpan && activeSpan.phase < 6 && u >= activeSpan.holdEnd) {
    split = easeInOut(spanRange(u, activeSpan.holdEnd, activeSpan.end));
    nextPhase = activeSpan.phase + 1;
  }
  const groundPhase = lineHot ? (activeSpan ? activeSpan.phase : 1) : 0;
  let inkPhase = groundPhase;
  if (split > 0.18 && nextPhase && timelineLight(nextPhase)) inkPhase = nextPhase;
  if (split > 0.82 && nextPhase) inkPhase = nextPhase;
  const ground = groundPhase ? TIMELINE_PHASE_COLOR[groundPhase] : '#09080E';
  const ink = inkPhase && timelineLight(inkPhase) ? '#09080E' : '#f4f1ea';
  const hot = groundPhase === 1 && split < 0.82;

  const phaseNodes = [...track.querySelectorAll('.phase')];
  const colStep = phaseNodes.length > 1
    ? phaseNodes[1].offsetLeft - phaseNodes[0].offsetLeft
    : stick.clientWidth / 6;
  const shiftCols = activeSpan ? (activeSpan.phase - 1) + split : 0;
  const push = shiftCols * colStep;
  const baseReach = phaseNodes[0]
    ? phaseNodes[0].offsetLeft + phaseNodes[0].offsetWidth
    : stick.clientWidth * 0.2;
  const grown = lineGrow * baseReach + (lineGrow > 0.9 ? push : 0);
  board.style.transform = push ? `translate3d(${Math.round(-push)}px, 0, 0)` : 'none';
  follow.style.width = `${Math.max(0, Math.round(grown))}px`;

  let weekLocal = 0;
  if (activeSpan) {
    weekLocal = Math.min(
      activeSpan.count,
      Math.max(0, (Math.min(u, activeSpan.weeksEnd) - activeSpan.start) / spec.perWeek),
    );
  }
  const current = activeSpan ? activeSpan.phase : 0;
  rows.forEach((row) => {
    const n = Number(row.dataset.phase);
    if (!current || bandP < 0.08) {
      row.hidden = true;
      row.style.transform = '';
      return;
    }
    if (n === current) {
      row.hidden = false;
      row.style.transform = `translate3d(${(-split * 100).toFixed(2)}%, 0, 0)`;
    } else if (n === nextPhase && split > 0.01) {
      row.hidden = false;
      row.style.transform = `translate3d(${((1 - split) * 100).toFixed(2)}%, 0, 0)`;
    } else {
      row.hidden = true;
      row.style.transform = '';
    }
  });
  if (activeSpan && rows[current - 1]) {
    [...rows[current - 1].querySelectorAll('.band-week')].forEach((button, index) => {
      let reveal = 0;
      if (index + 1 <= weekLocal) reveal = 1;
      else if (index === Math.floor(weekLocal)) reveal = easeInOut(spanRange(weekLocal - index, 0.06, 0.9));
      button.style.opacity = reveal.toFixed(3);
      button.style.visibility = reveal > 0.03 ? 'visible' : 'hidden';
      button.style.transform = `translate3d(${((1 - reveal) * 18).toFixed(1)}px, 0, 0)`;
    });
  }
  if (nextPhase && rows[nextPhase - 1]) {
    rows[nextPhase - 1].querySelectorAll('.band-week').forEach((button) => {
      button.style.opacity = '0';
      button.style.visibility = 'hidden';
    });
  }
  band.classList.toggle('is-last', !!(activeSpan && u >= activeSpan.weeksEnd && u <= activeSpan.holdEnd));

  const extras = [...section.querySelectorAll('.phase-extra')];
  const fold = bandP <= 0 ? 1 : 1 - bandP;
  if (bandP <= 0) {
    section.style.setProperty('--fold', '1');
    extras.forEach((el) => {
      el.style.height = '';
      el.style.overflow = '';
    });
    delete section.dataset.descW;
  } else {
    if (section.dataset.descW !== String(stick.clientWidth)) {
      section.classList.toggle('is-open', settleT > 0.04);
      section.style.setProperty('--fold', '1');
      extras.forEach((el) => { el.style.height = 'auto'; });
      extras.forEach((el) => { el.dataset.fullH = String(el.scrollHeight); });
      section.dataset.descW = String(stick.clientWidth);
    }
    section.style.setProperty('--fold', fold.toFixed(4));
    extras.forEach((el) => {
      const full = Number(el.dataset.fullH) || 0;
      el.style.overflow = 'hidden';
      el.style.height = `${Math.max(0, Math.round(full * fold))}px`;
    });
  }

  let frame = 'calendar';
  if (u >= lineEnd) frame = 'weeks';
  else if (lineT > 0.08) frame = 'line';
  else if (morphT >= 0.98) frame = 'phases';
  else if (morphT > 0.04) frame = 'morph';

  section.classList.toggle('is-open', settleT > 0.04);
  section.classList.toggle('is-hot', hot);
  section.classList.toggle('is-calendar', morphT < 0.5);
  section.classList.toggle('is-board', morphT > 0.15);
  section.classList.toggle('is-band', bandP > 0.04);
  section.style.setProperty('--ground', ground);
  section.style.setProperty('--ink', ink);
  section.style.setProperty('--line', groundPhase ? ink : '#FF0000');
  section.style.setProperty('--wash', nextPhase ? TIMELINE_PHASE_COLOR[nextPhase] : 'transparent');
  section.style.setProperty('--board', morphT > 0 ? '1' : '0');
  section.style.setProperty('--chrome', chrome.toFixed(4));
  section.style.setProperty('--band', bandP.toFixed(4));
  section.style.setProperty('--split', split.toFixed(4));
  section.style.setProperty('--meta', settleT.toFixed(4));
  section.style.setProperty('--ticks', ticksP.toFixed(4));
  section.style.setProperty('--weeks', weeksP.toFixed(4));
  if (groundPhase) section.dataset.ground = String(groundPhase);
  else delete section.dataset.ground;
  if (nextPhase && split > 0.02) section.dataset.wash = String(nextPhase);
  else delete section.dataset.wash;
  section.dataset.progress = scrolled.toFixed(3);
  section.dataset.units = total.toFixed(4);
  section.dataset.morphEnd = morphEnd.toFixed(4);
  section.dataset.phaseStart = morphEnd.toFixed(4);
  section.dataset.lineAt = settleEnd.toFixed(4);
  section.dataset.weekZero = lineEnd.toFixed(4);
  section.dataset.perWeek = String(spec.perWeek);
  section.dataset.frame = frame;
  section.dataset.split = split.toFixed(3);
  section.dataset.band = bandP.toFixed(3);
  if (frame === 'weeks' && activeSpan) {
    const shownWeek = Math.min(activeSpan.count, Math.max(1, Math.ceil(weekLocal)));
    section.dataset.week = String(activeSpan.firstWeek + shownWeek - 1);
    section.dataset.phase = String(activeSpan.phase);
  } else {
    delete section.dataset.week;
    if (frame === 'phases' || frame === 'line') section.dataset.phase = '1';
    else delete section.dataset.phase;
  }
  track.style.transform = 'none';
  calendar.style.visibility = morphT >= 0.995 ? 'hidden' : 'visible';
  calendar.setAttribute('aria-hidden', morphT < 0.85 ? 'false' : 'true');
  board.setAttribute('aria-hidden', morphT > 0.35 ? 'false' : 'true');
  band.setAttribute('aria-hidden', bandP > 0.2 ? 'false' : 'true');
}

function onScroll() {
  updateReveal();
  recessHero();
  updateRuler();
  updateRefs();
  placeTimeline();
  updateChapterBreaks(performance.now());
  if (!chapterTicking) {
    chapterTicking = true;
    requestAnimationFrame(updateChapters);
  }
}

addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => {
  document.querySelectorAll('.ways-head').forEach((head) => {
    delete head.dataset.flip;
  });
  updateRefs();
  placeTimeline();
  if (!chapterTicking) {
    chapterTicking = true;
    requestAnimationFrame(updateChapters);
  }
});
updateReveal();
recessHero();
updateRuler();
updateRefs();
placeTimeline();
requestAnimationFrame(updateChapters);
document.querySelectorAll('.point-figure img').forEach((img) => {
  if (img.complete) return;
  img.addEventListener('load', () => {
    if (!chapterTicking) {
      chapterTicking = true;
      requestAnimationFrame(updateChapters);
    }
  });
});
setupReferences();

function setupReferences() {
  const section = document.getElementById('references');
  if (!section) return;
  section.querySelectorAll('.ref-explain, .refs-statement').forEach(splitWords);
  section.querySelectorAll('.ref-explain').forEach((body) => {
    if (body.querySelector('.ref-explain-inner')) return;
    const inner = document.createElement('span');
    inner.className = 'ref-explain-inner';
    while (body.firstChild) inner.appendChild(body.firstChild);
    body.appendChild(inner);
  });
  updateRefs();
  const frames = [...section.querySelectorAll('.ref-frame')];
  const players = [];
  let wantPlay = false;
  let booted = false;

  function paintMute(item) {
    item.button.setAttribute('aria-pressed', String(item.muted));
    item.button.setAttribute('aria-label', item.muted ? 'Unmute' : 'Mute');
  }

  function applyMute(item, muted) {
    item.muted = muted;
    if (item.kind === 'youtube' && item.player) {
      if (muted) item.player.mute();
      else item.player.unMute();
    }
    if (item.kind === 'file' && item.player) item.player.muted = muted;
    paintMute(item);
  }

  function bindMute(item) {
    item.button.addEventListener('click', () => {
      if (!item.player) return;
      const muted = !item.muted;
      if (!muted) {
        players.forEach((other) => {
          if (other !== item) applyMute(other, true);
        });
        if (item.kind === 'youtube') item.player.playVideo();
        else item.player.play().catch(() => {});
      }
      applyMute(item, muted);
    });
  }

  function holdAtStart(item) {
    if (item.kind === 'youtube') {
      item.player.seekTo(item.start, true);
      if (wantPlay && !calm) item.player.playVideo();
      return;
    }
    item.player.currentTime = item.start;
    if (wantPlay && !calm) item.player.play().catch(() => {});
  }

  function syncPlayback() {
    players.forEach((item) => {
      if (!item.player) return;
      if (section.dataset.refsHold === '1' && item.kind === 'file') {
        item.player.pause();
        return;
      }
      if (wantPlay && !calm) {
        if (item.kind === 'youtube') item.player.playVideo();
        else item.player.play().catch(() => {});
      } else if (item.kind === 'youtube' && item.player.pauseVideo) item.player.pauseVideo();
      else if (item.kind === 'file') item.player.pause();
    });
  }

  function mountYouTube(item) {
    const mount = item.frame.querySelector('.ref-player');
    mount.id = 'ref-youtube';
    item.player = new YT.Player(mount, {
      videoId: item.id,
      host: 'https://www.youtube-nocookie.com',
      playerVars: {
        autoplay: calm ? 0 : 1,
        mute: 1,
        controls: 0,
        modestbranding: 1,
        rel: 0,
        fs: 0,
        disablekb: 1,
        iv_load_policy: 3,
        cc_load_policy: 0,
        playsinline: 1,
        start: item.start,
        origin: location.origin
      },
      events: {
        onReady: (event) => {
          event.target.mute();
          try { event.target.unloadModule('captions'); } catch (error) {}
          event.target.seekTo(item.start, true);
          if (wantPlay && !calm) event.target.playVideo();
        },
        onStateChange: (event) => {
          if (event.data === YT.PlayerState.PLAYING) {
            try { event.target.unloadModule('captions'); } catch (error) {}
          }
          if (event.data === YT.PlayerState.ENDED) holdAtStart(item);
        }
      }
    });
  }

  function mountFile(item) {
    const video = item.frame.querySelector('video');
    video.muted = true;
    const cue = () => { video.currentTime = item.start; };
    if (video.readyState >= 1) cue();
    else video.addEventListener('loadedmetadata', cue, { once: true });
    video.addEventListener('ended', () => holdAtStart(item));
    item.player = video;
    if (wantPlay && !calm) video.play().catch(() => {});
  }

  function boot() {
    if (booted) return;
    booted = true;
    frames.forEach((frame) => {
      const item = {
        frame,
        kind: frame.dataset.kind,
        id: frame.dataset.id,
        start: Number(frame.dataset.start) || 0,
        button: frame.querySelector('.ref-mute'),
        muted: true,
        player: null
      };
      players.push(item);
      bindMute(item);
      paintMute(item);
    });
    players.filter((item) => item.kind === 'file').forEach(mountFile);
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      wantPlay = entry.isIntersecting;
      if (wantPlay) boot();
      syncPlayback();
    });
  }, { threshold: 0 });
  observer.observe(section);
}

setupPerception();
setupWays();

function setupPerception() {
  const section = document.getElementById('perception');
  const canvas = document.getElementById('perception-c');
  if (!section || !canvas) return;
  const pgl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!pgl) return;

  const WORDS = [['FROM', 'INTERACTION'], ['TO', 'PERCEPTION', '.']];
  const WORD_FONT = '700 {size}px Helvetica Neue, Helvetica, Arial, sans-serif';
  const WORD_START = 0.04;
  const WORD_STEP = 0.095;
  const WORD_FADE = 0.06;
  const BURST_FROM = 0.56;
  const BURST_TO = 0.88;
  const SWIRL_FROM = 0.72;
  const WAVE_SPEED = 1.0;
  const WAVE_GAP = 0.05;
  const WAVE_GRAIN = 0.07;

  const vert = `
attribute vec2 a;
void main() {
  gl_Position = vec4(a, 0.0, 1.0);
}`;

  const frag = `
precision highp float;
uniform vec2 res, zone;
uniform float t, speed, spacing, grain, burstP, swirlP;
uniform sampler2D tex;

vec3 hex(float r, float g, float b) { return vec3(r, g, b) / 255.0; }

vec3 palette(float v) {
  vec3 c = hex(9.,8.,14.);
  c = mix(c, hex(45.,40.,110.),  smoothstep(0.03, 0.17, v));
  c = mix(c, hex(58.,70.,255.),  smoothstep(0.17, 0.31, v));
  c = mix(c, hex(38.,56.,44.),   smoothstep(0.34, 0.43, v));
  c = mix(c, hex(120.,235.,185.),smoothstep(0.47, 0.62, v));
  c = mix(c, hex(255.,229.,138.),smoothstep(0.62, 0.71, v));
  c = mix(c, hex(255.,106.,61.), smoothstep(0.71, 0.80, v));
  c = mix(c, hex(255.,50.,66.),  smoothstep(0.80, 0.90, v));
  return c;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

float zoneDist(vec2 p) {
  float rad = min(0.12, min(zone.x, zone.y) * 0.9);
  vec2 q = abs(p) - (zone - rad);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
}

vec3 shade(vec2 fc, float cell, float burst) {
  float aspect = res.x / res.y;
  vec2 cid = floor(fc / cell);
  vec2 cc = (cid + 0.5) * cell;
  vec2 pc = (cc / res - 0.5) * vec2(aspect, 1.0);
  float h = hash(cid);
  float h2 = hash(cid + floor(t * 3.0) * 7.13);
  bool blocky = cell > 1.5;

  vec2 ps = blocky ? pc + normalize(pc + 1e-4) * burst * h * 0.07
                   : (fc / res - 0.5) * vec2(aspect, 1.0);

  float r = length(ps);
  float ang = swirlP * (9.0 / (1.0 + 4.0 * r)) + swirlP * 0.35 * t;
  float cs = cos(ang), sn = sin(ang);
  ps = mat2(cs, -sn, sn, cs) * ps;

  float a = atan(ps.y, ps.x);
  float d = zoneDist(ps);
  d += 0.012 * sin(a * 3.0 + t * 0.4) + 0.007 * sin(a * 6.0 - t * 0.7 + d * 20.0);

  float band = pow(0.5 + 0.5 * cos(d / spacing * 6.28318 - t * speed * 2.0), 1.8);
  float fadeIn = smoothstep(0.05, 0.28, d);
  float fadeOut = 1.0 - 0.45 * smoothstep(0.15, 0.5, d);
  float v = band * fadeIn * fadeOut * 1.15;
  if (blocky) v *= 0.75 + 0.5 * h2;

  vec3 col = palette(v);

  vec2 tuv = ps / vec2(aspect, 1.0) + 0.5;
  if (tuv.x > 0.0 && tuv.x < 1.0 && tuv.y > 0.0 && tuv.y < 1.0) {
    col = mix(col, vec3(0.97, 0.96, 0.92), texture2D(tex, tuv).a);
  }

  if (blocky && h2 < burst * burst * 0.5 + smoothstep(0.25, 1.0, swirlP) * 1.3) col = palette(0.0);
  return col;
}

float cellFor(float lvl, float u) { return lvl < 0.5 ? 1.0 : max(2.0, exp2(lvl) * u); }

void main() {
  float aspect = res.x / res.y;
  vec2 fc = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
  vec2 p = (fc / res - 0.5) * vec2(aspect, 1.0);

  float dmax = max(length(max(vec2(aspect * 0.5, 0.5) - zone, 0.0)), 0.2);
  float dn = clamp(zoneDist(p) / dmax, 0.0, 1.2);

  float front = 1.1 - burstP * 1.3;
  float burst = smoothstep(front - 0.3, front + 0.3, dn) * step(0.001, burstP);

  float u = res.y / 900.0;
  float L = min(burst * 6.0, 5.99);
  float l0 = floor(L);
  float f = smoothstep(0.0, 1.0, fract(L));
  vec3 col = shade(fc, cellFor(l0, u), burst);
  if (f > 0.001) col = mix(col, shade(fc, cellFor(l0 + 1.0, u), burst), f);

  float vanish = smoothstep(0.8, 1.0, swirlP);
  col = mix(col, palette(0.0), vanish);
  col += (hash(gl_FragCoord.xy) - 0.5) * grain * 0.6 * (1.0 - vanish);
  gl_FragColor = vec4(col, 1.0);
}`;

  function compile(type, source) {
    const shader = pgl.createShader(type);
    pgl.shaderSource(shader, source);
    pgl.compileShader(shader);
    return shader;
  }

  const program = pgl.createProgram();
  pgl.attachShader(program, compile(pgl.VERTEX_SHADER, vert));
  pgl.attachShader(program, compile(pgl.FRAGMENT_SHADER, frag));
  pgl.linkProgram(program);
  if (!pgl.getProgramParameter(program, pgl.LINK_STATUS)) {
    const linked = pgl.getAttachedShaders(program).map((shader) => pgl.getShaderInfoLog(shader)).join('\n');
    canvas.dataset.shader = `${pgl.getProgramInfoLog(program)}\n${linked}`;
    return;
  }

  const buffer = pgl.createBuffer();
  pgl.bindBuffer(pgl.ARRAY_BUFFER, buffer);
  pgl.bufferData(pgl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), pgl.STATIC_DRAW);
  const position = pgl.getAttribLocation(program, 'a');
  const uniforms = {};
  ['res', 'zone', 't', 'speed', 'spacing', 'grain', 'burstP', 'swirlP', 'tex'].forEach((name) => {
    uniforms[name] = pgl.getUniformLocation(program, name);
  });

  const tex = pgl.createTexture();
  pgl.bindTexture(pgl.TEXTURE_2D, tex);
  pgl.texParameteri(pgl.TEXTURE_2D, pgl.TEXTURE_MIN_FILTER, pgl.LINEAR);
  pgl.texParameteri(pgl.TEXTURE_2D, pgl.TEXTURE_MAG_FILTER, pgl.LINEAR);
  pgl.texParameteri(pgl.TEXTURE_2D, pgl.TEXTURE_WRAP_S, pgl.CLAMP_TO_EDGE);
  pgl.texParameteri(pgl.TEXTURE_2D, pgl.TEXTURE_WRAP_T, pgl.CLAMP_TO_EDGE);
  pgl.texImage2D(pgl.TEXTURE_2D, 0, pgl.RGBA, 1, 1, 0, pgl.RGBA, pgl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));

  const plate = document.createElement('canvas');
  const ink = plate.getContext('2d');
  let tokens = [];
  let zone = [0.6, 0.2];
  let fontSize = 100;
  let scrollNow = 0;
  let lastState = '';
  let running = false;

  function lineStr(words) {
    return words.reduce((sum, word, index) => sum + (index && word !== '.' ? ' ' : '') + word, '');
  }

  function layout() {
    const width = plate.width;
    const height = plate.height;
    ink.font = WORD_FONT.replace('{size}', '100');
    const widest = Math.max(...WORDS.map((line) => ink.measureText(lineStr(line)).width));
    fontSize = Math.min((width * 0.62) / Math.max(1, widest) * 100, height * 0.2);
    ink.font = WORD_FONT.replace('{size}', String(fontSize));
    const gap = fontSize * 1.05;
    const capH = fontSize * 0.72;
    const top = height / 2 - gap / 2 + capH / 2;
    tokens = [];
    let textW = 0;
    WORDS.forEach((line, lineIndex) => {
      const widthOf = ink.measureText(lineStr(line)).width;
      textW = Math.max(textW, widthOf);
      const left = (width - widthOf) / 2;
      line.forEach((word, index) => {
        const prefix = lineStr(line.slice(0, index));
        const x = left + ink.measureText(prefix).width + (index && word !== '.' ? ink.measureText(' ').width : 0);
        tokens.push({ word, x, y: top + lineIndex * gap });
      });
    });
    zone = [(textW / 2 + height * 0.06) / height, ((gap + capH) / 2 + height * 0.08) / height];
    lastState = '';
  }

  function wordAlpha(index, progress) {
    return Math.max(0, Math.min(1, (progress - (WORD_START + index * WORD_STEP)) / WORD_FADE));
  }

  function drawWords(progress) {
    const state = tokens.map((_, index) => wordAlpha(index, progress).toFixed(2)).join();
    if (state === lastState) return;
    lastState = state;
    ink.clearRect(0, 0, plate.width, plate.height);
    ink.font = WORD_FONT.replace('{size}', String(fontSize));
    ink.textAlign = 'left';
    ink.textBaseline = 'alphabetic';
    tokens.forEach((token, index) => {
      const alpha = wordAlpha(index, progress);
      if (alpha <= 0.003) return;
      ink.fillStyle = `rgba(255,255,255,${alpha})`;
      ink.fillText(token.word, token.x, token.y + (1 - alpha) * fontSize * 0.12);
    });
    pgl.bindTexture(pgl.TEXTURE_2D, tex);
    pgl.pixelStorei(pgl.UNPACK_FLIP_Y_WEBGL, false);
    pgl.texImage2D(pgl.TEXTURE_2D, 0, pgl.RGBA, pgl.RGBA, pgl.UNSIGNED_BYTE, plate);
  }

  function ease(from, to, value) {
    const k = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return k * k * (3 - 2 * k);
  }

  function resize() {
    const stick = section.querySelector('.perception-stick');
    const width = Math.max(1, stick.clientWidth);
    const height = Math.max(1, stick.clientHeight);
    if (canvas.width === width && canvas.height === height && plate.width === width) return;
    canvas.width = width;
    canvas.height = height;
    plate.width = width;
    plate.height = height;
    layout();
  }

  function paint(now) {
    const rect = section.getBoundingClientRect();
    const travel = Math.max(1, section.offsetHeight - window.innerHeight);
    const target = calm ? 0.5 : Math.max(0, Math.min(1, -rect.top / travel));
    scrollNow = calm ? 0.5 : scrollNow + (target - scrollNow) * 0.05;
    resize();
    drawWords(scrollNow);
    pgl.viewport(0, 0, canvas.width, canvas.height);
    pgl.useProgram(program);
    pgl.bindBuffer(pgl.ARRAY_BUFFER, buffer);
    pgl.enableVertexAttribArray(position);
    pgl.vertexAttribPointer(position, 2, pgl.FLOAT, false, 0, 0);
    pgl.uniform2f(uniforms.res, canvas.width, canvas.height);
    pgl.uniform2f(uniforms.zone, zone[0], zone[1]);
    pgl.uniform1f(uniforms.t, calm ? 0 : now / 1000);
    pgl.uniform1f(uniforms.speed, WAVE_SPEED);
    pgl.uniform1f(uniforms.spacing, WAVE_GAP);
    pgl.uniform1f(uniforms.grain, WAVE_GRAIN);
    pgl.uniform1f(uniforms.burstP, ease(BURST_FROM, BURST_TO, scrollNow));
    pgl.uniform1f(uniforms.swirlP, ease(SWIRL_FROM, 1, scrollNow));
    pgl.activeTexture(pgl.TEXTURE0);
    pgl.bindTexture(pgl.TEXTURE_2D, tex);
    pgl.uniform1i(uniforms.tex, 0);
    pgl.drawArrays(pgl.TRIANGLE_STRIP, 0, 4);
  }

  function frame(now) {
    const rect = section.getBoundingClientRect();
    const near = rect.bottom > 0 && rect.top < window.innerHeight;
    if (!near) {
      running = false;
      return;
    }
    paint(now);
    if (calm) {
      running = false;
      return;
    }
    requestAnimationFrame(frame);
  }

  function wake() {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }

  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', () => {
    resize();
    wake();
  });
  wake();
}

(function () {
  const menu = document.querySelector('.site-menu');
  if (!menu) return;
  const toggle = menu.querySelector('.menu-toggle');
  const panel = menu.querySelector('.menu-panel');

  function setOpen(open) {
    menu.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) panel.removeAttribute('hidden');
    else panel.setAttribute('hidden', '');
  }

  function updateMenuShown() {
    const brief = document.getElementById('brief');
    const show = brief.getBoundingClientRect().top < window.innerHeight * 0.92;
    menu.classList.toggle('is-shown', show);
    menu.setAttribute('aria-hidden', show ? 'false' : 'true');
    if (!show) setOpen(false);
  }

  function rippleBars() {
    if (calm) return;
    toggle.classList.remove('is-rippling');
    void toggle.offsetWidth;
    toggle.classList.add('is-rippling');
  }

  toggle.addEventListener('click', () => {
    rippleBars();
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });

  toggle.addEventListener('animationend', (event) => {
    if (event.animationName === 'menu-line-bounce' && event.target === toggle.querySelector('.menu-line:last-child')) {
      toggle.classList.remove('is-rippling');
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setOpen(false);
  });

  addEventListener('scroll', updateMenuShown, { passive: true });
  addEventListener('resize', updateMenuShown);
  updateMenuShown();

  setupTalkTimer(() => setOpen(false));
})();

function setupTalkTimer(closeMenu) {
  const timer = document.getElementById('talk-timer');
  const menuBtn = document.querySelector('.menu-timer');
  if (!timer || !menuBtn) return;

  const DURATION = 8 * 60 * 1000;
  const ECHO = [
    [58, 70, 255],
    [120, 235, 185],
    [255, 229, 138],
    [255, 106, 61],
    [255, 50, 66],
  ];
  const ECHO_LAG = [0.14, 0.28, 0.44, 0.64, 0.9];

  const readout = timer.querySelector('.talk-readout');
  const ctrl = timer.querySelector('.talk-ctrl');
  const host = timer.querySelector('.talk-ghosts');
  const clock = timer.querySelector('.talk-clock');
  const ghosts = new Array(ECHO.length);
  const echoes = ECHO_LAG.map(() => ({ y: null }));

  for (let i = ECHO.length - 1; i >= 0; i--) {
    const ghost = document.createElement('span');
    ghost.className = 'talk-ghost';
    ghost.style.color = `rgb(${ECHO[i][0]}, ${ECHO[i][1]}, ${ECHO[i][2]})`;
    host.appendChild(ghost);
    ghosts[i] = ghost;
  }

  let running = false;
  let endsAt = 0;
  let runId = 0;
  let decayOn = false;
  let decayLast = 0;
  let shown = '8:00';

  function formatTime(ms) {
    const total = ms <= 0 ? 0 : Math.ceil(ms / 1000);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  }

  function render(ms) {
    const label = formatTime(ms);
    if (label === shown) return;
    shown = label;
    readout.textContent = label;
  }

  function endDecay() {
    decayOn = false;
    echoes.forEach((echo) => { echo.y = null; });
    ghosts.forEach((ghost) => {
      ghost.style.opacity = '0';
      ghost.style.transform = 'translateY(0px)';
    });
  }

  function decayFrame(now) {
    if (!decayOn) return;
    const dt = Math.min((now - decayLast) / 1000, 0.05);
    decayLast = now;
    const live = readout.getBoundingClientRect().top - clock.getBoundingClientRect().top;
    let lead = live;
    for (let i = 0; i < echoes.length; i++) {
      if (echoes[i].y == null) echoes[i].y = live;
      const follow = 1 - Math.exp(-dt / ECHO_LAG[i]);
      echoes[i].y += (lead - echoes[i].y) * follow;
      lead = echoes[i].y;
    }
    for (let i = 0; i < ghosts.length; i++) {
      const lag = echoes[i].y - live;
      const fall = Math.pow(1 - (i + 1) / (ghosts.length + 1), 0.85);
      const seen = Math.min(1, Math.abs(lag) / 0.35);
      ghosts[i].style.transform = `translateY(${(live + lag * 4.5).toFixed(2)}px)`;
      ghosts[i].style.opacity = (fall * seen).toFixed(3);
    }
    requestAnimationFrame(decayFrame);
  }

  function startDecay() {
    const label = readout.textContent;
    ghosts.forEach((ghost) => { ghost.textContent = label; });
    echoes.forEach((echo) => { echo.y = null; });
    decayOn = true;
    if (calm) {
      ghosts.forEach((ghost, i) => {
        const fall = Math.pow(1 - (i + 1) / (ghosts.length + 1), 0.85);
        ghost.style.transform = `translateY(${(i + 1) * 4}px)`;
        ghost.style.opacity = fall.toFixed(3);
      });
      return;
    }
    decayLast = performance.now();
    requestAnimationFrame(decayFrame);
  }

  function tick(now) {
    if (!running) return;
    const left = endsAt - now;
    if (left <= 0) {
      ring();
      return;
    }
    render(left);
    if (!running) return;
    runId = requestAnimationFrame(tick);
  }

  function start() {
    endDecay();
    endsAt = performance.now() + DURATION;
    running = true;
    timer.classList.remove('is-stopped', 'is-ringing');
    render(DURATION);
    ctrl.setAttribute('aria-label', 'Stop timer');
    runId = requestAnimationFrame(tick);
  }

  function halt() {
    running = false;
    cancelAnimationFrame(runId);
    endDecay();
    timer.classList.remove('is-ringing');
    timer.classList.add('is-stopped');
    ctrl.setAttribute('aria-label', 'Restart timer');
  }

  function ring() {
    running = false;
    render(0);
    timer.classList.remove('is-stopped');
    timer.classList.add('is-ringing');
    ctrl.setAttribute('aria-label', 'Stop timer');
    startDecay();
  }

  function hide() {
    running = false;
    cancelAnimationFrame(runId);
    endDecay();
    timer.classList.remove('is-ringing', 'is-stopped');
    timer.hidden = true;
    document.body.classList.remove('has-timer');
    menuBtn.classList.remove('is-on');
    menuBtn.setAttribute('aria-pressed', 'false');
    shown = '';
    render(DURATION);
  }

  function show() {
    timer.hidden = false;
    document.body.classList.add('has-timer');
    menuBtn.classList.add('is-on');
    menuBtn.setAttribute('aria-pressed', 'true');
    start();
  }

  menuBtn.addEventListener('click', () => {
    if (timer.hidden) show();
    else hide();
    closeMenu();
  });

  ctrl.addEventListener('click', () => {
    if (running || timer.classList.contains('is-ringing')) halt();
    else start();
  });
}

function setupFooter() {
  const footer = document.querySelector('.site-footer');
  const canvas = document.getElementById('footer-c');
  if (!footer || !canvas) return;
  const style = canvas.style;
  style.position = 'absolute';
  style.inset = '0';
  style.width = '100%';
  style.height = '100%';
  style.zIndex = '0';

  const gl = canvas.getContext('webgl', {
    antialias: false,
    alpha: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) return;

  const SPEED = 1.05;
  const REACH = 1.05;
  const SPACING = 0.68;
  const GRAIN = 0.02;

  const vert = `
attribute vec2 a;
varying vec2 uv;
void main() {
  uv = a * 0.5 + 0.5;
  gl_Position = vec4(a, 0.0, 1.0);
}`;

  // Bottom-up: uv.y is 0 at the bottom. The hero inverts this (y = 1.0 - uv.y) so its waves fall.
  const frag = `
precision highp float;
varying vec2 uv;
uniform float t, speed, reach, spacing, grain;

vec3 hex(float r, float g, float b) { return vec3(r, g, b) / 255.0; }

vec3 palette(float v) {
  vec3 col = hex(35., 34., 48.);
  col = mix(col, hex(45., 40., 110.), smoothstep(0.03, 0.17, v));
  col = mix(col, hex(58., 70., 255.), smoothstep(0.17, 0.31, v));
  col = mix(col, hex(38., 56., 44.), smoothstep(0.34, 0.43, v));
  col = mix(col, hex(120., 235., 185.), smoothstep(0.47, 0.62, v));
  col = mix(col, hex(255., 229., 138.), smoothstep(0.62, 0.71, v));
  col = mix(col, hex(255., 106., 61.), smoothstep(0.71, 0.80, v));
  col = mix(col, hex(255., 50., 66.), smoothstep(0.80, 0.90, v));
  return col;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  float x = uv.x;
  float y = uv.y;
  float w = -0.028 * cos((x - 0.35) * 9.0 + 0.45 * sin(t * 0.5))
            + 0.009 * sin(x * 18.0 - t * 0.85);
  float yy = y - w;
  float wave = 0.5 + 0.5 * cos(yy / spacing * 6.28318 - t * speed * 2.0);
  float band = smoothstep(0.55, 0.94, wave);
  float fall = pow(clamp(1.0 - yy / reach, 0.0, 1.0), 0.8);
  float side = exp(-pow((x - 0.5) / 1.05, 8.0));
  float v = band * fall * side * 0.58;
  vec3 col = palette(v) + (hash(gl_FragCoord.xy) - 0.5) * grain * (0.4 + v * 2.0);
  vec3 bg = hex(9., 8., 14.);
  vec3 lo = 2.0 * bg * col;
  vec3 hi = 1.0 - 2.0 * (1.0 - bg) * (1.0 - col);
  vec3 lit = step(vec3(0.5), col);
  vec3 hard = lo * (1.0 - lit) + hi * lit;
  col = mix(bg, hard, 0.42);
  gl_FragColor = vec4(col, 1.0);
}`;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
    return shader;
  }

  const vs = compile(gl.VERTEX_SHADER, vert);
  const fs = compile(gl.FRAGMENT_SHADER, frag);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, 'a');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

  const u = {};
  ['t', 'speed', 'reach', 'spacing', 'grain'].forEach((key) => {
    u[key] = gl.getUniformLocation(prog, key);
  });

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.disable(gl.DEPTH_TEST);
  gl.useProgram(prog);

  let running = false;

  function resize() {
    const d = Math.min(devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(canvas.clientWidth * d));
    const height = Math.max(1, Math.floor(canvas.clientHeight * d));
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
  }

  function paint(ms) {
    if (canvas.clientWidth < 2 || canvas.clientHeight < 2) return;
    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(u.t, calm ? 0 : (ms / 1000) * WAVE_SLOW);
    gl.uniform1f(u.speed, SPEED);
    gl.uniform1f(u.reach, REACH);
    gl.uniform1f(u.spacing, SPACING);
    gl.uniform1f(u.grain, GRAIN);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(ms) {
    const rect = footer.getBoundingClientRect();
    const near = rect.bottom > 0 && rect.top < window.innerHeight;
    if (!near) {
      running = false;
      return;
    }
    paint(ms);
    if (calm) {
      running = false;
      return;
    }
    requestAnimationFrame(frame);
  }

  function wake() {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }

  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', () => {
    resize();
    wake();
  });
  wake();
}

setupFooter();
