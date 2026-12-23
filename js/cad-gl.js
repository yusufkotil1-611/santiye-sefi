/* Çizim ekran motoru — WebGL2 ile milyonlarca çizgiyi tek seferde çizer; WebGL2 yoksa Canvas2D'ye düşer.
   Kullanım: const R = SSCadGL(canvas); R.scene(sc); R.draw({ cx, cy, k, W, H, dpr, light, vis, lw, fast }) — cx/cy dünya merkezi, k piksel/birim */
(function (G) {
  'use strict';
  const VS_L = `#version 300 es
  precision highp float; precision highp int; precision highp usampler2D;
  layout(location=0) in vec4 p; layout(location=1) in uint col; layout(location=2) in uint meta; layout(location=3) in float ph;
  uniform vec2 cam; uniform float k; uniform vec2 res; uniform float dpr; uniform bool light; uniform bool weights; uniform vec4 lts[64]; uniform usampler2D vis;
  flat out vec4 vc; out float vd; flat out float hw; out float vu; flat out vec4 lt;
  vec4 paint(uint c){ vec3 r=vec3(float((c>>16)&255u),float((c>>8)&255u),float(c&255u))/255.; float a=float((c>>24)&127u)/127.; float l=dot(r,vec3(.3,.59,.11));
    if((c&0x80000000u)!=0u) r=light?vec3(.09,.11,.13):vec3(.93,.95,.97); else if(light){ if(l>.62) r*=.62/l*.72; } else if(l<.2) r=mix(r,vec3(.62,.7,.85),.5); return vec4(r,a); }
  void main(){
    int la=int(meta&65535u); if(texelFetch(vis,ivec2(la%256,la/256),0).r==0u){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec2 a=(p.xy-cam)*k, b=(p.zw-cam)*k, d=b-a; float L=length(d); vec2 t=L>1e-6?d/L:vec2(1.,0.), n=vec2(-t.y,t.x);
    float w=float(meta>>24); hw=.5*dpr*(weights&&w>20.?1.1+w/28.:1.15); float s=(gl_VertexID&1)==0?-1.:1., e=(gl_VertexID&2)==0?0.:1.;
    vec2 q=mix(a,b,e)+t*(e*2.-1.)*hw*.6+n*s*(hw+1.); vd=s*(hw+1.); vu=ph*k+(e*L+(e*2.-1.)*hw*.6); lt=lts[int((meta>>16)&255u)]*k; vc=paint(col); gl_Position=vec4(q/res*2.,0.,1.);
  }`;
  const FS_L = `#version 300 es
  precision highp float; flat in vec4 vc; in float vd; flat in float hw; in float vu; flat in vec4 lt; out vec4 o;
  void main(){ float a=clamp(hw+.5-abs(vd),0.,1.); float per=lt.x+lt.y+lt.z+lt.w; if(lt.y>0.&&per>5.){ float m=mod(vu,per); if(!(m<lt.x||(m>lt.x+lt.y&&m<lt.x+lt.y+lt.z))) discard; } a*=vc.a; o=vec4(vc.rgb*a,a); }`;
  const VS_T = `#version 300 es
  precision highp float; precision highp int; precision highp usampler2D;
  layout(location=0) in vec2 p; layout(location=1) in uint col; layout(location=2) in uint lay; uniform vec2 cam; uniform float k; uniform vec2 res; uniform bool light; uniform usampler2D vis; flat out vec4 vc;
  void main(){ int la=int(lay); if(texelFetch(vis,ivec2(la%256,la/256),0).r==0u){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec3 r=vec3(float((col>>16)&255u),float((col>>8)&255u),float(col&255u))/255.; float a=float((col>>24)&127u)/127., l=dot(r,vec3(.3,.59,.11)); if((col&0x80000000u)!=0u) r=light?vec3(.16,.18,.2):vec3(.86,.88,.9); else if(light){ if(l>.62) r*=.62/l*.85; } else if(l<.2) r=mix(r,vec3(.62,.7,.85),.35);
    a*=.88; vc=vec4(r*a,a); gl_Position=vec4((p-cam)*k/res*2.,0.,1.); }`;
  const FS_T = `#version 300 es
  precision highp float; flat in vec4 vc; out vec4 o; void main(){ o=vc; }`;
  const CH = 2048;

  /* Ardışık parçaları öbekleyip kutularını çıkarır: ekran dışındaki öbekler hiç çizilmez */
  function chunks(f, stride, n, two) {
    const m = Math.ceil(n / CH), b = new Float32Array(m * 4);
    for (let c = 0; c < m; c++) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = c * CH, e = Math.min(n, i + CH); i < e; i++) { const j = i * stride; for (let q = 0; q <= (two ? 2 : 0); q += 2) { const x = f[j + q], y = f[j + q + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } } b.set([x0, y0, x1, y1], c * 4); }
    return b;
  }

  function gl2(cv) {
    const gl = cv.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl) return null;
    let pl, pt, ul, ut, vl, vt, bl, bt, tex, sc = null, cl, ct;
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); return p; };
    const loc = (p, l) => Object.fromEntries(l.map((n) => [n, gl.getUniformLocation(p, n)]));
    function init() { pl = prog(VS_L, FS_L); pt = prog(VS_T, FS_T); ul = loc(pl, ['cam', 'k', 'res', 'dpr', 'light', 'weights', 'lts', 'vis']); ut = loc(pt, ['cam', 'k', 'res', 'light', 'vis']); vl = gl.createVertexArray(); vt = gl.createVertexArray(); tex = gl.createTexture(); }
    init();
    const attrL = (first, step) => { gl.bindBuffer(gl.ARRAY_BUFFER, bl); const o = first * 32, s = 32 * step; gl.vertexAttribPointer(0, 4, gl.FLOAT, false, s, o); gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_INT, s, o + 16); gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_INT, s, o + 20); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, s, o + 24); };
    function upload() {
      if (bl) { gl.deleteBuffer(bl); gl.deleteBuffer(bt); } bl = gl.createBuffer(); bt = gl.createBuffer(); if (!sc) return;
      gl.bindVertexArray(vl); gl.bindBuffer(gl.ARRAY_BUFFER, bl); gl.bufferData(gl.ARRAY_BUFFER, sc.seg, gl.STATIC_DRAW); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(vt); gl.bindBuffer(gl.ARRAY_BUFFER, bt); gl.bufferData(gl.ARRAY_BUFFER, sc.tri, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0); gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_INT, 16, 8); gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_INT, 16, 12); gl.bindVertexArray(null);
      if (gl.getError() === gl.OUT_OF_MEMORY) throw new Error('Ekran belleği yetmedi');
      cl = chunks(new Float32Array(sc.seg), 8, sc.ns, true); ct = chunks(new Float32Array(sc.tri), 4, sc.nt, false);
    }
    /* görünen öbekleri birleşik aralıklar hâlinde dolaş */
    const runs = (b, n, X0, Y0, X1, Y1, unit, cb) => { let s = -1; const m = b.length / 4; for (let c = 0; c <= m; c++) { const j = c * 4, on = c < m && b[j] <= X1 && b[j + 2] >= X0 && b[j + 1] <= Y1 && b[j + 3] >= Y0; if (on && s < 0) s = c; else if (!on && s >= 0) { const a = s * CH, e = Math.min(n, c * CH); cb(a - (a % unit), e); s = -1; } } };
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); bl = bt = null; }); cv.addEventListener('webglcontextrestored', () => { init(); upload(); R.onrestore && R.onrestore(); });
    const R = {
      kind: 'webgl2', scene(s) { sc = s; upload(); },
      draw(v) {
        if (gl.isContextLost()) return; gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (!sc) return;
        const n = sc.layers.length, h = Math.ceil(n / 256), t = new Uint8Array(256 * h); for (let i = 0; i < n; i++) t[i] = v.vis[i] ? 1 : 0;
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, 256, h, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const x = v.cx - sc.origin[0], y = v.cy - sc.origin[1], k = v.k * v.dpr, hx = v.W / 2 / v.k, hy = v.H / 2 / v.k, B = [x - hx, y - hy, x + hx, y + hy];
        if (sc.nt) { gl.useProgram(pt); gl.uniform2f(ut.cam, x, y); gl.uniform1f(ut.k, k); gl.uniform2f(ut.res, cv.width, cv.height); gl.uniform1i(ut.light, v.light ? 1 : 0); gl.uniform1i(ut.vis, 0); gl.bindVertexArray(vt); runs(ct, sc.nt, ...B, 3, (a, e) => gl.drawArrays(gl.TRIANGLES, a, Math.min(sc.nt, Math.ceil(e / 3) * 3) - a)); }
        gl.useProgram(pl); gl.uniform2f(ul.cam, x, y); gl.uniform1f(ul.k, k); gl.uniform2f(ul.res, cv.width, cv.height); gl.uniform1f(ul.dpr, v.dpr); gl.uniform1i(ul.light, v.light ? 1 : 0); gl.uniform1i(ul.weights, v.lw ? 1 : 0); gl.uniform1i(ul.vis, 0);
        const lt = new Float32Array(256); sc.lts.slice(0, 64).forEach((q, i) => lt.set(q, i * 4)); lt[1] = 0; gl.uniform4fv(ul.lts, lt); gl.bindVertexArray(vl); const st = v.fast ? 3 : 1;
        runs(cl, sc.ns, ...B, 1, (a, e) => { attrL(a, st); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.floor((e - a) / st)); }); gl.bindVertexArray(null);
      },
      destroy() { sc = null; const x = gl.getExtension('WEBGL_lose_context'); if (bl) { gl.deleteBuffer(bl); gl.deleteBuffer(bt); } if (x) x.loseContext(); },
    };
    return R;
  }

  function css(c, light) { let r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255; const a = ((c >>> 24) & 127) / 127, l = (0.3 * r + 0.59 * g + 0.11 * b) / 255; if (c >>> 31) return light ? `rgba(23,28,33,${a})` : `rgba(237,242,247,${a})`; if (light && l > 0.62) { const q = (0.62 / l) * 0.72; r *= q; g *= q; b *= q; } else if (!light && l < 0.2) { r = r / 2 + 79; g = g / 2 + 89; b = b / 2 + 108; } return `rgba(${r | 0},${g | 0},${b | 0},${a})`; }

  function c2d(cv) {
    const cx = cv.getContext('2d'); let sc = null;
    return {
      kind: '2d', scene(s) { sc = s; },
      draw(v) {
        cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); if (!sc) return; const k = v.k * v.dpr, X = (x) => (x - v.cx) * k + cv.width / 2, Y = (y) => cv.height / 2 - (y - v.cy) * k, hx = v.W / 2 / v.k, hy = v.H / 2 / v.k, [ox, oy] = sc.origin;
        const tf = new Float32Array(sc.tri), tu = new Uint32Array(sc.tri), by = new Map(); for (let i = 0; i < sc.nt; i += 3) { const j = i * 4; if (!v.vis[tu[j + 3]]) continue; const x = tf[j] + ox, y = tf[j + 1] + oy; if (Math.abs(x - v.cx) > hx * 3 || Math.abs(y - v.cy) > hy * 3) continue; const c = tu[j + 2]; let p = by.get(c); if (!p) by.set(c, (p = new Path2D())); p.moveTo(X(x), Y(y)); p.lineTo(X(tf[j + 4] + ox), Y(tf[j + 5] + oy)); p.lineTo(X(tf[j + 8] + ox), Y(tf[j + 9] + oy)); p.closePath(); }
        by.forEach((p, c) => { cx.fillStyle = css(c, v.light); cx.fill(p); }); const ln = new Map(), u = sc._u || (sc._u = new Uint32Array(sc.seg)); let m = 0, min = sc.ns > 60000 ? 0.6 / v.k : 0;
        G.SSCad.query(sc, [v.cx - hx, v.cy - hy, v.cx + hx, v.cy + hy], v.vis, (i, a, b, c, d) => { if (min && Math.abs(c - a) + Math.abs(d - b) < min) return false; const q = u[i * 8 + 4], lt = (u[i * 8 + 5] >> 16) & 255, key = q * 64 + lt; let p = ln.get(key); if (!p) ln.set(key, (p = { p: new Path2D(), c: q, lt })); p.p.moveTo(X(a), Y(b)); p.p.lineTo(X(c), Y(d)); return ++m > 160000; });
        cx.lineWidth = 1.15 * v.dpr; ln.forEach((o) => { const l = sc.lts[o.lt], per = l[0] + l[1] + l[2] + l[3]; cx.setLineDash(o.lt && per * k > 5 ? l.map((q) => q * k) : []); cx.strokeStyle = css(o.c, v.light); cx.stroke(o.p); }); cx.setLineDash([]);
      },
      destroy() { sc = null; },
    };
  }
  G.SSCadGL = (cv) => { let r = null; try { r = gl2(cv); } catch (e) { console.warn('WebGL2 kullanılamadı:', e.message); const n = cv.cloneNode(); cv.replaceWith(n); cv = n; } r = r || c2d(cv); r.canvas = cv; return r; };
  G.SSCadGL.css = css;
})(window);
