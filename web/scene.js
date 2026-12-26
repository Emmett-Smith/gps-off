// The 3D view: a slab of the San Juan Mountains drawn from the same elevation grid the navigator uses.
(function () {
  "use strict";
  const T = THREE, KM = .001, EX = 1.35, W = 138000, H = 108000, CX = W / 2, CY = H / 2, HAZE = [.80, .865, .895];
  const S = window.Scene3 = {}; let R, scene, cam, uni, dem, levels = [], heli, rotor, beam, pts, pickN = 0;
  const P = S.pos = (x, y, z) => new T.Vector3((x - CX) * KM, z * EX * KM, -(y - CY) * KM);
  S.cam = { yaw: .5, pitch: .75, dist: 120, tx: CX, ty: CY, tz: 2800 };
  const half = v => { const s = v < 0 ? 32768 : 0; v = Math.abs(v); if (v < 6.1e-5) return s; const e = Math.floor(Math.log2(v)), m = Math.round((v / 2 ** e - 1) * 1024); return s + ((e + 15) << 10) + m; };
  const magTex = g => { const d = new Uint16Array(g.nx * g.ny); for (let i = 0; i < d.length; i++) d[i] = half(g.data[i] * g.scale / 1000 || 1e-4); const t = new T.DataTexture(d, g.nx, g.ny, 1028, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; };
  // Colors of a survey magnetic map: weak field blue, strong field red.
  const RAMP = `vec3 ramp(float v){ v=v/(.22+abs(v)); vec3 a=vec3(.09,.15,.45),b=vec3(.13,.47,.67),c=vec3(.86,.90,.83),d=vec3(.95,.66,.24),e=vec3(.66,.15,.11);
    return v<-.45?mix(a,b,clamp((v+.9)/.45,0.,1.)):v<0.?mix(b,c,(v+.45)/.45):v<.45?mix(c,d,v/.45):mix(d,e,clamp((v-.45)/.4,0.,1.)); }`;
  S.ramp = v => { v /= 1000; v = v / (.22 + Math.abs(v)); const A = [[23, 38, 115], [33, 120, 171], [219, 230, 212], [242, 168, 61], [168, 38, 28]], u = Math.max(0, Math.min(3.999, v < 0 ? (v + .9) / .45 : 2 + (v < .45 ? v / .45 : 1 + (v - .45) / .4))), i = u | 0; return A[i].map((a, k) => (a + (A[i + 1][k] - a) * (u - i)) / 255); };
  const HGT = `uniform sampler2D hTex; float hgt(vec2 m){ ivec2 q=ivec2(clamp(floor((m-15.)/60.+.5),vec2(0.),vec2(2299.,1799.))); return texelFetch(hTex,q,0).r; }
    vec3 world(vec2 m,float z){ return vec3((m.x-${CX}.)*${KM},z*${EX}*${KM},-(m.y-${CY}.)*${KM}); }`;

  S.init = (canvas, G) => {
    dem = G.dem; R = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: /shot/.test(location.search) }); R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setClearColor(new T.Color().setRGB(...HAZE, T.SRGBColorSpace));
    scene = new T.Scene(); cam = new T.PerspectiveCamera(38, 1, .05, 900);
    const n = dem.nx * dem.ny, hf = new Float32Array(n), nm = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) hf[i] = dem.data[i];
    for (let j = 0; j < dem.ny; j++) for (let i = 0; i < dem.nx; i++) { const k = j * dem.nx + i, a = hf[k - (i > 0)], b = hf[k + (i < dem.nx - 1)], c = hf[k - (j > 0 ? dem.nx : 0)], d = hf[k + (j < dem.ny - 1 ? dem.nx : 0)], u = (a - b) / 120 * EX, v = (c - d) / 120 * EX, l = Math.hypot(u, v, 1); nm[k * 4] = 127.5 + 127.5 * u / l; nm[k * 4 + 1] = 127.5 + 127.5 * v / l; nm[k * 4 + 2] = 127.5 + 127.5 / l; nm[k * 4 + 3] = 255; }
    const h = new T.DataTexture(hf, dem.nx, dem.ny, 1028, T.FloatType); h.needsUpdate = true;
    const nt = new T.DataTexture(nm, dem.nx, dem.ny, T.RGBAFormat); nt.minFilter = T.LinearMipmapLinearFilter; nt.magFilter = T.LinearFilter; nt.generateMipmaps = true; nt.anisotropy = 4; nt.needsUpdate = true;
    const ph = new T.Texture(G.photo); ph.minFilter = T.LinearMipmapLinearFilter; ph.anisotropy = 8; ph.needsUpdate = true;
    uni = { hTex: { value: h }, nTex: { value: nt }, photo: { value: ph }, mag: { value: magTex(G.old) }, magOn: { value: 0 }, far: { value: 200 } };
    const g = new T.BufferGeometry(), M = 192, v = new Float32Array((M + 1) ** 2 * 3), ix = new Uint32Array(M * M * 6);
    for (let j = 0, k = 0; j <= M; j++) for (let i = 0; i <= M; i++) { v[k++] = i - M / 2; v[k++] = j - M / 2; v[k++] = i === 0 || j === 0 || i === M || j === M ? 1 : 0; }
    for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = j * (M + 1) + i; ix[k++] = a; ix[k++] = a + 1; ix[k++] = a + M + 1; ix[k++] = a + 1; ix[k++] = a + M + 2; ix[k++] = a + M + 1; }
    g.setAttribute("position", new T.BufferAttribute(v, 3)); g.setIndex(new T.BufferAttribute(ix, 1));
    for (let l = 0; l < 5; l++) {                             // five nested squares, each twice as coarse as the one inside it
      const m = new T.Mesh(g, new T.ShaderMaterial({
        side: T.DoubleSide, uniforms: { ...uni, c: { value: new T.Vector2() }, s: { value: 60 * 2 ** l }, hole: { value: new T.Vector4() } },
        vertexShader: `precision highp sampler2D; uniform vec2 c; uniform float s; varying vec2 m; varying float dist; ${HGT}
          void main(){ m=c+position.xy*s; vec2 q=clamp(m,vec2(0.),vec2(${W}.,${H}.)); m=q; vec3 p=world(q,hgt(q)-position.z*s*.5); vec4 e=viewMatrix*vec4(p,1.); dist=-e.z; gl_Position=projectionMatrix*e; }`,
        fragmentShader: `precision highp float; uniform sampler2D nTex,photo,mag; uniform float magOn,far; uniform vec4 hole; varying vec2 m; varying float dist; ${RAMP}
          void main(){ if(m.x>hole.x&&m.x<hole.z&&m.y>hole.y&&m.y<hole.w) discard; vec2 uv=m/vec2(${W}.,${H}.);
            vec3 n=normalize(texture2D(nTex,(m-15.)/vec2(${dem.nx * 60}.,${dem.ny * 60}.)+.0002).xyz*2.-1.); float sh=clamp(dot(n,normalize(vec3(-.55,.5,.62))),0.,1.);
            vec3 col=pow(texture2D(photo,vec2(uv.x,uv.y)).rgb,vec3(.86))*(.62+.62*sh);
            if(magOn>0.){ float f=texture2D(mag,uv).r; vec3 k=ramp(f)*(.50+.62*sh); float w=fwidth(f*10.)+1e-5, q=abs(fract(f*10.-.5)-.5)/w; k=mix(k,k*.62,(1.-smoothstep(.4,1.3,q))*smoothstep(.45,.12,w)*.8); col=mix(col,k,magOn*.93); }
            float fog=1.-exp(-pow(dist/far,2.2)); gl_FragColor=vec4(mix(col,vec3(${HAZE}),fog*.82),1.); }`
      })); m.frustumCulled = false; scene.add(m); levels.push(m);
    }
    walls(); sprites(); helicopter();
    addEventListener("resize", S.size); S.size(); controls(canvas);
  };
  function walls() {
    const v = [], ix = [], edge = [], q = 300; for (let x = 0; x <= W; x += q) edge.push([x, 0]); for (let y = 0; y <= H; y += q) edge.push([W, y]); for (let x = W; x >= 0; x -= q) edge.push([x, H]); for (let y = H; y >= 0; y -= q) edge.push([0, y]);
    edge.forEach(([x, y], i) => { const t = dem.at(x, y); for (const z of [t, 900]) { const p = P(x, y, z); v.push(p.x, p.y, p.z); } if (i) { const a = 2 * i - 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(v), 3)); g.setIndex(ix);
    scene.add(new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: uni, vertexShader: "varying float y; void main(){ y=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `varying float y; void main(){ float b=.5+.5*sin(y*9.+sin(y*3.1)*2.); gl_FragColor=vec4(mix(vec3(.36,.38,.40),vec3(.47,.47,.46),b)*smoothstep(.2,4.5,y)*.35+vec3(.30,.33,.37)*.8,1.); }` })));
  }
  // Dots that sit on the ground (guesses) or in the air (trails). Heights for guesses come straight from the elevation texture.
  function dots(max, o) {
    const g = new T.BufferGeometry(), p = new Float32Array(max * 3), c = new Float32Array(max * 3); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("color", new T.BufferAttribute(c, 3)); g.setDrawRange(0, 0);
    const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { hTex: uni.hTex, size: { value: o.size }, rim: { value: o.rim || 0 }, px: { value: R.getPixelRatio() }, a: { value: o.a || 1 } },
      vertexShader: `precision highp sampler2D; uniform float size,px; varying vec3 k; ${HGT} void main(){ k=color; float z=position.z<-1.?hgt(position.xy)+35.:position.z; vec4 e=viewMatrix*vec4(world(position.xy,z),1.); e.xyz*=.997; gl_Position=projectionMatrix*e; gl_PointSize=size*px; }`,
      fragmentShader: `uniform float rim,a; varying vec3 k; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; gl_FragColor=vec4(r>1.-rim?k*.35:k,a*smoothstep(1.,.75,r)); }`, vertexColors: true })); m.frustumCulled = false; m.renderOrder = o.order || 1; scene.add(m); return { m, p, c, g };
  }
  S.cloud = null; S.trail = {};
  function sprites() { S.cloud = dots(60000, { size: 2.6, a: .9, order: 3 }); S.trail.real = dots(24000, { size: 5, rim: .3, order: 4 }); S.trail.guess = dots(24000, { size: 2.6, order: 2 }); S.trail.none = dots(24000, { size: 2.6, order: 1 }); S.ring = dots(400, { size: 2.4, order: 5 }); }
  S.setDots = (d, n) => { d.g.attributes.position.needsUpdate = d.g.attributes.color.needsUpdate = true; d.g.setDrawRange(0, n); };
  function helicopter() {
    heli = new T.Group(); const mat = c => new T.MeshStandardMaterial({ color: c, roughness: .55, metalness: .1 }), add = (g, c, x, y, z, rx = 0, rz = 0, s) => { const m = new T.Mesh(g, mat(c)); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); if (s) m.scale.set(...s); heli.add(m); return m; };
    add(new T.SphereGeometry(1, 24, 16), "#f4f5f2", 0, 0, 0, 0, 0, [.62, .68, 1.15]); add(new T.SphereGeometry(1, 24, 16), "#26364a", 0, .12, -.42, 0, 0, [.53, .55, .8]);
    add(new T.CylinderGeometry(.09, .2, 2.7, 12), "#f4f5f2", 0, .22, 2.1, Math.PI / 2); add(new T.SphereGeometry(1, 12, 8), "#c2187a", 0, .55, 3.35, 0, 0, [.05, .5, .26]);
    add(new T.CylinderGeometry(.045, .045, 3.2, 8), "#c2187a", 0, -.12, -2.5, Math.PI / 2); add(new T.SphereGeometry(.13, 12, 8), "#c2187a", 0, -.12, -4.1);   // the magnetometer boom on the nose
    add(new T.CylinderGeometry(.05, .05, .5, 8), "#26364a", 0, .85, .1); for (const s of [-1, 1]) add(new T.CylinderGeometry(.045, .045, 2.3, 8), "#26364a", s * .55, -.88, -.05, Math.PI / 2);
    rotor = new T.Group(); for (const a of [0, Math.PI / 2]) { const b = new T.Mesh(new T.CylinderGeometry(.09, .09, 6, 6), mat("#26364a")); b.rotation.z = Math.PI / 2; b.scale.set(.35, 1, 1); const q = new T.Group(); q.rotation.y = a; q.add(b); rotor.add(q); } rotor.position.y = 1.1; heli.add(rotor);
    const disc = new T.Mesh(new T.CircleGeometry(3, 40), new T.MeshBasicMaterial({ color: "#26364a", transparent: true, opacity: .13, side: T.DoubleSide, depthWrite: false })); disc.rotation.x = Math.PI / 2; disc.position.y = 1.1; heli.add(disc);
    scene.add(heli, new T.HemisphereLight("#ffffff", "#6f7a70", 2.1)); const sun = new T.DirectionalLight("#fff4df", 2.2); sun.position.set(-5, 6, -4); scene.add(sun);
    beam = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 8), new T.MeshBasicMaterial({ color: "#ffe066", transparent: true, opacity: .9 })); scene.add(beam);
  }
  S.heli = (x, y, z, head, bank, laser, t) => {
    const p = P(x, y, z), d = cam.position.distanceTo(p), k = Math.max(.008, d * .0034); heli.position.copy(p); heli.scale.setScalar(k); heli.rotation.set(0, -head, 0); rotor.rotation.y = t * 9;
    const g = P(x, y, dem.at(x, y)); beam.visible = laser; if (laser) { beam.position.set(p.x, (p.y + g.y) / 2, p.z); beam.scale.set(d * .0009, Math.max(.001, p.y - g.y), d * .0009); }
  };
  S.magMap = g => { uni.mag.value.dispose(); uni.mag.value = magTex(g); }; S.magOn = v => { uni.magOn.value = v; }; S.magNow = () => uni.magOn.value;
  S.size = () => { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 52 : 38; cam.updateProjectionMatrix(); };
  S.shift = 0;
  S.render = () => {
    const c = S.cam, t = P(c.tx, c.ty, c.tz), cp = Math.cos(c.pitch); cam.position.set(t.x + c.dist * cp * Math.sin(c.yaw), t.y + c.dist * Math.sin(c.pitch), t.z + c.dist * cp * Math.cos(c.yaw));
    const mx = cam.position.x / KM + CX, my = CY - cam.position.z / KM, fl = P(0, 0, dem.at(mx, my) + 60).y; if (mx > 0 && my > 0 && mx < W && my < H && cam.position.y < fl) cam.position.y = fl; cam.lookAt(t);
    cam.setViewOffset(innerWidth, innerHeight, S.shiftX || 0, S.shift || 0, innerWidth, innerHeight);
    const b = Math.max(0, Math.min(3, Math.floor(Math.log2(c.dist / 16)))); let hole = [1, 1, 0, 0];
    levels.forEach((m, l) => { const s = 60 * 2 ** (b + l), u = m.material.uniforms, x = Math.round((c.tx) / (2 * s)) * 2 * s + 15, y = Math.round((c.ty) / (2 * s)) * 2 * s + 15; u.s.value = s; u.c.value.set(x, y); u.hole.value.set(...hole); hole = [x - 92 * s, y - 92 * s, x + 92 * s, y + 92 * s]; });
    uni.far.value = Math.max(60, c.dist * 2.6); R.render(scene, cam);
  };
  S.project = (x, y, z) => { const v = P(x, y, z).project(cam); return v.z > 1 ? null : [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  S.touched = false;
  function controls(el) {
    const at = new Map(); let gap = 0;
    el.addEventListener("pointerdown", e => { el.setPointerCapture(e.pointerId); at.set(e.pointerId, [e.clientX, e.clientY]); el.classList.add("drag"); });
    const up = e => { at.delete(e.pointerId); gap = 0; if (!at.size) el.classList.remove("drag"); }; el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("pointermove", e => { const o = at.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; at.set(e.pointerId, [e.clientX, e.clientY]); S.touched = true;
      if (at.size === 2) { const [a, b] = [...at.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(gap / g); gap = g; return; }
      S.cam.yaw -= dx * .005; S.cam.pitch = Math.max(.12, Math.min(1.5, S.cam.pitch + dy * .004)); });
    const zoom = k => { S.cam.dist = Math.max(1.2, Math.min(230, S.cam.dist * k)); S.zoomed = true; }; S.zoom = zoom;
    el.addEventListener("wheel", e => { e.preventDefault(); S.touched = true; zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .004)); }, { passive: false });
  }
})();
