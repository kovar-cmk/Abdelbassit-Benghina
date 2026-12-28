'use strict';
/* The server rack behind the page. Raw WebGL2, no library.
   Every box is one instance of a single cube, so a rack is one draw call.
   Red shows the rack as an x-ray wireframe, blue shows it solid.
   It draws only while something moves, plus 12 times a second for the lights. */
const Rack = (() => {
  const cv = document.getElementById('rack');
  const gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  const none = { side() {}, focus() {}, pause() {}, has: () => false };
  if (!gl) return none;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const U = 0.62, TOP = 0;

  /* ---------- What is in the rack, top to bottom: name, height, type ---------- */
  const LIST = [['PATCH-01', 1, 'patch'], ['ACC-1', 1, 'sw'], ['CORE-1', 2, 'sw'], ['', 1, ''], ['FW-01', 1, 'fw'], ['WEB-01', 2, 'srv'],
    ['FILES-01', 2, 'disk'], ['', 1, ''], ['SEG-01', 1, 'fw'], ['DLP-01', 1, 'fw'], ['LOG-01', 2, 'disk'], ['INTEL-01', 1, 'srv'], ['', 1, ''],
    ['RECON-01', 1, 'fw'], ['PROBE-01', 2, 'srv'], ['PHISH-01', 1, 'fw'], ['UPS-01', 3, 'ups']];
  const FRAME = 31, units = {}, inst = [], labels = [];
  const [BODY, PORT, LED, INNER, POST, FLOOR] = [0, 1, 2, 3, 4, 5];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const box = (x, y, z, w, h, d, type, unit) => inst.push(x, y, z, w, h, d, type, unit, rnd());
  let y = TOP;
  LIST.forEach(([name, n, kind], i) => {
    const h = n * U, c = y - h / 2;
    y -= h;
    if (!name) { box(0, c, -0.1, 5.6, h - 0.05, 0.12, BODY, FRAME); return; }
    units[name] = { i, y: c };
    labels.push({ name, y: c + (n > 1 ? h / 2 - U / 2 : 0), i });
    box(0, c, -3, 5.6, h - 0.06, 6, BODY, i);
    // inside: only the x-ray view shows these
    for (let k = 0; k < 3; k++) box(-1.7 + k * 1.6, c - h * 0.28, -2.4 - (k % 2) * 1.7, 1.3, 0.04, 1.9, INNER, i);
    for (let k = 0; k < 7; k++) box(-2.2 + rnd() * 4.4, c - h * 0.12, -1 - rnd() * 4, 0.25 + rnd() * 0.4, h * 0.25, 0.25 + rnd() * 0.5, INNER, i);
    if (kind === 'sw' || kind === 'patch') {
      const rows = kind === 'sw' ? 2 * n : 2;
      for (let r = 0; r < rows; r++) for (let k = 0; k < 24; k++) {
        const px = -1 + k * 0.137 + Math.floor(k / 6) * 0.06, py = c + (rows / 2 - 0.5 - r) * 0.23;
        box(px, py - 0.02, 0.01, 0.105, 0.11, 0.03, PORT, i);
        if (kind === 'sw') box(px, py + 0.065, 0.02, 0.05, 0.028, 0.02, LED, i);
      }
    } else if (kind === 'srv' || kind === 'disk') {
      const cols = kind === 'disk' ? 12 : 8, w = 3.4 / cols;
      for (let k = 0; k < cols; k++) {
        box(-1 + (k + 0.5) * w, c, 0.02, w - 0.05, h - 0.2, 0.06, PORT, i);
        box(-1 + (k + 0.5) * w, c - h / 2 + 0.17, 0.06, 0.07, 0.035, 0.03, LED, i);
      }
    } else if (kind === 'fw') {
      for (let k = 0; k < 10; k++) { box(0.35 + k * 0.2, c - 0.02, 0.01, 0.14, 0.17, 0.03, PORT, i); box(0.35 + k * 0.2, c + 0.12, 0.02, 0.08, 0.03, 0.02, LED, i); }
      for (let k = 0; k < 9; k++) box(-0.95 + k * 0.1, c, 0.01, 0.03, 0.26, 0.02, PORT, i);
    } else {
      for (let k = 0; k < 22; k++) box(-1 + k * 0.16, c, 0.01, 0.05, h - 0.5, 0.02, PORT, i);
      for (let k = 0; k < 5; k++) box(-2.4 + k * 0.16, c - 0.35, 0.02, 0.1, 0.06, 0.02, LED, i);
    }
  });
  const BOT = y;
  for (const x of [-3, 3]) for (const z of [0, -6.4]) box(x, BOT / 2, z, 0.3, -BOT + 0.5, 0.3, POST, FRAME);
  box(0, 0.32, -3.2, 6.5, 0.3, 6.9, POST, FRAME);
  box(0, BOT - 0.25, -3.2, 6.5, 0.3, 6.9, POST, FRAME);
  const nRack = inst.length / 9;
  box(0, BOT - 0.5, 2, 90, 0.1, 60, FLOOR, FRAME);

  /* ---------- Cables: tubes from the patch panel down to the switches ---------- */
  const tube = [], tidx = [], UP = [0, 1, 0];
  const add = (a, b, r, bulge, side, ua, ub, tone) => {
    const N = 36, S = 6, base = tube.length / 11, P = t => {
      const s = Math.sin(Math.PI * t), e = t * t * (3 - 2 * t);
      return [a[0] + (b[0] - a[0]) * e + side * s, a[1] + (b[1] - a[1]) * e - 0.25 * s, a[2] + (b[2] - a[2]) * t + bulge * s];
    }, seedt = rnd();
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = P(t), q = P(Math.min(1, t + 0.01)), o = P(Math.max(0, t - 0.01));
      const T = norm(sub(q, o)), A = norm(cross(T, Math.abs(T[1]) > 0.9 ? [1, 0, 0] : UP)), B = cross(T, A);
      for (let k = 0; k < S; k++) {
        const g = k / S * 6.2832, n = [0, 1, 2].map(j => A[j] * Math.cos(g) + B[j] * Math.sin(g));
        tube.push(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r, ...n, t, seedt, ua, ub, tone);
        if (i < N) { const c = base + i * S + k, d = base + i * S + (k + 1) % S; tidx.push(c, d, c + S, d, d + S, c + S); }
      }
    }
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const at = (n, x, dy = 0) => [x, units[n].y + dy, 0.05];
  const link = (n1, x1, n2, x2, bulge, side, r = 0.04, d1 = 0, d2 = 0) => add(at(n1, x1, d1), at(n2, x2, d2), r, bulge, side, units[n1].i, units[n2].i, 0.45);
  for (let k = 0; k < 7; k++) link('PATCH-01', -0.9 + k * 0.45, 'ACC-1', -0.75 + k * 0.45, 0.35 + (k % 3) * 0.1, 0.1, 0.035, -0.13, 0.1);
  for (let k = 0; k < 4; k++) link('CORE-1', 1.2 + k * 0.28, 'FW-01', 0.75 + k * 0.4, 0.7 + k * 0.08, 0.35, 0.04, -0.3, -0.02);
  link('CORE-1', 2.35, 'WEB-01', 2.6, 1, 0.8, 0.05, -0.1, 0);
  link('CORE-1', 2.2, 'FILES-01', 2.7, 1.2, 1.1, 0.05, -0.3, 0.2);
  link('FILES-01', 2.6, 'LOG-01', 2.6, 0.9, 0.9, 0.05, -0.2, 0);
  add([2.9, 3, 1.5], [2.45, units['CORE-1'].y + 0.3, 0.05], 0.13, 1.1, 1.2, FRAME, units['CORE-1'].i, 1);
  add([3.3, BOT - 0.4, 3], [2.9, units['WEB-01'].y, 0.7], 0.13, 0.3, 1.1, FRAME, FRAME, 1);

  /* ---------- Shaders ---------- */
  const HEAD = `#version 300 es
precision highp float;
uniform float uTime,uPlane,uFrom,uTo,uDim,uActive; uniform vec3 uEye;
const vec3 RED=vec3(.74,.38,.41), BLUE=vec3(.40,.60,.82);
vec3 base(float s){return mix(vec3(.063,.082,.110),vec3(.082,.067,.075),s);} // the page background
float side(vec3 w){return w.y>uPlane?uTo:uFrom;}
float glow(vec3 w){return uFrom==uTo?0.:exp(-abs(w.y-uPlane)*3.5);}
float fog(vec3 w){return exp(-max(0.,length((w-uEye)*vec3(1.,.55,1.))-7.)*.075);}`;
  const VERT = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform float uSlide[32]; uniform vec3 uOff; uniform vec2 uShift;`;
  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    }
    gl.linkProgram(p);
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const boxP = prog(VERT + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aUV;
layout(location=3) in vec3 iO; layout(location=4) in vec3 iS; layout(location=5) in vec3 iT;
out vec3 w,n; out vec2 uv; flat out vec3 t;
void main(){ vec3 p=aP*iS+iO; p.z+=uSlide[int(iT.y)]; w=p+uOff; n=aN; uv=aUV; t=iT;
 gl_Position=uVP*vec4(w,1.); gl_Position.xy+=uShift*gl_Position.w; }`, HEAD + `
in vec3 w,n; in vec2 uv; flat in vec3 t; out vec4 o;
void main(){
 float s=side(w), ty=t.x, f=fog(w), act=step(abs(t.y-uActive),.1);
 vec2 e2=min(uv,1.-uv)/max(fwidth(uv),vec2(1e-5)); float line=1.-smoothstep(.7,1.7,min(e2.x,e2.y));
 vec3 A=mix(BLUE,RED,s), c;
 float on=step(.32,fract(sin(t.z*91.7+floor(uTime*(1.+t.z*4.)))*437.5));
 if(ty>4.5){ vec2 g=abs(fract(w.xz*.33)-.5); vec2 fw=max(fwidth(w.xz*.33),vec2(1e-4)); float l=1.-smoothstep(0.,1.5,min((.5-g.x)/fw.x,(.5-g.y)/fw.y));
  float pool=exp(-length(w.xz-vec2(0.,2.))*.17); c=A*(l*.22+.06)*pool; }
 else if(ty>1.5&&ty<2.5){ c=A*(on*.95+.1)+on*.08; }
 else if(s>.5){
  if(line<.08) discard;
  float k=ty<.5?.6:ty<1.5?.16:ty<3.5?.34:.45;
  c=A*line*(k+act*.9)+vec3(.9,.75,.75)*line*act*.15; }
 else {
  if(ty>2.5&&ty<3.5) discard;
  vec3 L=normalize(vec3(-.45,.55,.8)); float d=max(0.,dot(n,L));
  vec3 b=ty<.5?vec3(.095,.112,.15):ty<1.5?vec3(.008,.01,.016):vec3(.06,.072,.098);
  float rimx=smoothstep(-3.2,3.2,w.x);
  c=b*(.35+d*1.9)+A*b*3.*rimx*(.4+max(0.,n.x))+line*(ty<1.5&&ty>.5?.05:.11)*mix(vec3(.6,.7,.9),A,.4);
  c+=act*(A*(ty<.5?.055:.02)+line*A*.9); }
 c=c*f*uDim+A*glow(w)*(.5+line);
 o=vec4(c+base(s),1.); }`);
  const tubeP = prog(VERT + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT; layout(location=3) in vec3 aU;
out vec3 w,n; out vec2 t; flat out float tone;
void main(){ vec3 p=aP; p.z+=mix(uSlide[int(aU.x)],uSlide[int(aU.y)],aT.x); w=p+uOff; n=aN; t=aT; tone=aU.z; gl_Position=uVP*vec4(w,1.); gl_Position.xy+=uShift*gl_Position.w; }`, HEAD + `
in vec3 w,n; in vec2 t; flat in float tone; out vec4 o;
void main(){ vec3 A=mix(BLUE,RED,side(w)); float d=max(0.,dot(normalize(n),normalize(vec3(-.45,.55,.8))));
 float v=fract(uTime*.14+t.y-t.x*.6), p=pow(v,26.);
 vec3 c=A*(.12+d*.75)*tone+vec3(1.)*pow(d,14.)*.25*tone+(A+.2)*p*.9;
 o=vec4(c*fog(w)*mix(uDim,1.,.15)+A*glow(w)+base(side(w)),1.); }`);
  const textP = prog(VERT + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aU; out vec3 w; out vec2 uv; flat out float un;
void main(){ vec3 p=aP; p.z+=uSlide[int(aU.z)]; w=p; uv=aU.xy; un=aU.z; gl_Position=uVP*vec4(w,1.); gl_Position.xy+=uShift*gl_Position.w; }`, HEAD + `
in vec3 w; in vec2 uv; flat in float un; uniform sampler2D uTex; out vec4 o;
void main(){ float a=texture(uTex,uv).a, act=step(abs(un-uActive),.1); vec3 A=mix(BLUE,RED,side(w)); o=vec4(mix(vec3(.72),mix(A,vec3(1.),.75),act)*fog(w)*mix(uDim,1.,act*.6)+base(side(w)),a); }`);

  /* ---------- Buffers ---------- */
  const buf = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  const attr = (loc, n, stride, off, div) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride * 4, off * 4); if (div) gl.vertexAttribDivisor(loc, 1); };
  const cube = [];
  for (const [n, u, v] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]])
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) cube.push(...[0, 1, 2].map(k => n[k] / 2 + u[k] * (a - 0.5) + v[k] * (b - 0.5)), ...n, a, b);
  const vBox = gl.createVertexArray(); gl.bindVertexArray(vBox);
  buf(new Float32Array(cube)); attr(0, 3, 8, 0); attr(1, 3, 8, 3); attr(2, 2, 8, 6);
  buf(new Float32Array(inst)); attr(3, 3, 9, 0, 1); attr(4, 3, 9, 3, 1); attr(5, 3, 9, 6, 1);
  const vTube = gl.createVertexArray(); gl.bindVertexArray(vTube);
  buf(new Float32Array(tube)); attr(0, 3, 11, 0); attr(1, 3, 11, 3); attr(2, 2, 11, 6); attr(3, 3, 11, 8);
  buf(new Uint16Array(tidx), gl.ELEMENT_ARRAY_BUFFER);
  const vText = gl.createVertexArray(), tex = gl.createTexture(); let nText = 0;
  const drawLabels = () => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), q = []; c.width = 512; c.height = 1024;
    g.font = '600 44px Saira,sans-serif'; g.fontStretch = 'condensed'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    labels.forEach((l, i) => {
      g.fillText(l.name, 6, i * 60 + 32);
      const [x0, x1, y0, y1, z] = [-2.66, 0.35, l.y - 0.176, l.y + 0.176, 0.02], [v0, v1] = [i * 60 / 1024, (i * 60 + 60) / 1024];
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) q.push(a ? x1 : x0, b ? y1 : y0, z, a, b ? v0 : v1, l.i);
    });
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.bindVertexArray(vText); buf(new Float32Array(q)); attr(0, 3, 6, 0); attr(1, 3, 6, 3); nText = q.length / 6;
  };
  drawLabels();
  document.fonts?.load('600 44px Saira').then(() => { drawLabels(); wake(); });

  /* ---------- Camera ---------- */
  const mid = BOT / 2;
  const SHOTS = {
    hero: { e: [-6.2, -2.2, 10.5], t: [0.4, -4.6, -1.5], dim: 1 },
    labs: { e: [6.5, -3, 12], t: [0, mid + 1, -2], dim: 0.42 },
    end: { e: [-2.5, BOT + 1.2, 9.5], t: [0.6, mid + 1.5, -2], dim: 0.32 }
  };
  const shot = n => {
    if (SHOTS[n]) return { ...SHOTS[n], u: -1 };
    const u = units[n]; return { e: [-3.9, u.y + 2.1, 7.6], t: [0.1, u.y - 0.25, 0.4], dim: 0.8, u: u.i };
  };
  let goal = shot('hero'), pos = { e: [-9, 1, 16], t: [0, -4, -2], dim: 0 };
  const slide = new Float32Array(32);
  let from = 1, to = 1, plane = BOT - 2, sweeping = false, last = 0, raf = 0, paused = true, W = 0, H = 0, tick = 0;
  const size = () => {
    const r = Math.min(devicePixelRatio || 1, 1.5); W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * r; cv.height = H * r; gl.viewport(0, 0, cv.width, cv.height); wake();
  };
  const frame = now => {
    raf = 0; if (paused || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const k = still ? 1 : 1 - Math.exp(-dt * 3.6); let move = 0;
    for (const a of ['e', 't']) for (let i = 0; i < 3; i++) { const d = goal[a][i] - pos[a][i]; pos[a][i] += d * k; move += Math.abs(d); }
    pos.dim += (goal.dim - pos.dim) * k;
    for (let i = 0; i < 31; i++) { const d = (i === goal.u ? 2.6 : 0) - slide[i]; slide[i] += d * k; move += Math.abs(d); }
    if (sweeping) { plane -= dt * 20; if (still || plane < BOT - 2) { sweeping = false; from = to; } move = 1; }
    draw(still ? 1 : now / 1000);
    if (move > 0.004) raf = requestAnimationFrame(frame);
    else if (!still) { clearTimeout(tick); tick = setTimeout(() => raf ||= requestAnimationFrame(frame), 80); }
  };
  const wake = () => { clearTimeout(tick); if (!raf && !paused) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const draw = time => {
    const wide = W > 860, asp = W / H, fov = wide ? 0.8 : 1.05, F = 1 / Math.tan(fov / 2), n = 0.3, f = 120;
    const z = norm(sub(pos.e, pos.t)), x = norm(cross(UP, z)), yy = cross(z, x), e = pos.e;
    const V = [x[0], yy[0], z[0], 0, x[1], yy[1], z[1], 0, x[2], yy[2], z[2], 0, -dot(x, e), -dot(yy, e), -dot(z, e), 1];
    const P = [F / asp, 0, 0, 0, 0, F, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0], VP = [];
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) VP.push(P[r] * V[c * 4] + P[4 + r] * V[c * 4 + 1] + P[8 + r] * V[c * 4 + 2] + P[12 + r] * V[c * 4 + 3]);
    const v = sweeping ? 0.5 : to; gl.clearColor(0.063 + 0.019 * v, 0.082 - 0.015 * v, 0.11 - 0.035 * v, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    const use = ({ p, u }) => {
      gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1fv(u.uSlide, slide); gl.uniform3f(u.uOff, 0, 0, 0);
      gl.uniform2f(u.uShift, wide ? 0.4 : 0, wide ? 0 : 0.36); gl.uniform1f(u.uTime, time % 1000); gl.uniform1f(u.uPlane, plane); gl.uniform1f(u.uFrom, from); gl.uniform1f(u.uTo, to);
      gl.uniform1f(u.uDim, pos.dim); gl.uniform1f(u.uActive, goal.u); gl.uniform3fv(u.uEye, e); return u;
    };
    let u = use(boxP); gl.bindVertexArray(vBox);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, inst.length / 9);
    gl.uniform1f(u.uActive, -9); gl.uniform1fv(u.uSlide, ZERO); gl.uniform1f(u.uDim, pos.dim * 0.5);
    for (const ox of wide ? [-7.2, 7.2, 14.4] : [7.2]) { gl.uniform3f(u.uOff, ox, 0, 0); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, nRack); }
    use(tubeP); gl.bindVertexArray(vTube); gl.drawElements(gl.TRIANGLES, tidx.length, gl.UNSIGNED_SHORT, 0);
    use(textP); gl.bindVertexArray(vText); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, nText); gl.disable(gl.BLEND);
  };
  const ZERO = new Float32Array(32);
  new ResizeObserver(size).observe(cv);
  document.addEventListener('visibilitychange', wake);
  return {
    side(red, sweep = true) { const v = red ? 1 : 0; if (sweep && !paused && v !== to) { from = to; to = v; plane = 2; sweeping = true; } else { from = to = v; sweeping = false; } wake(); },
    focus(name, dim) { goal = shot(name); if (dim) goal.dim = dim; if (W <= 860 && name === 'hero') goal.dim = 0.5; if (still) pos.dim = goal.dim; wake(); },
    pause(v) { paused = v; wake(); },
    has: n => n in SHOTS || n in units,
    names: Object.keys(units)
  };
})();
