// Real Chicago (OSM footprints, light baked in Blender). One geometry, two readings:
// Blume's clay model outside the scan wave, the raw ctOS data-city inside it.
import * as THREE from 'three'

const WAVE = /* glsl */`
uniform float uWave, uTime, uPx; uniform vec3 uOrigin;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
// signed metres behind (+) / ahead (-) of the wavefront, broken into city-block steps
float behind(vec3 w){
  vec2 cell=floor(w.xz/38.);
  return uWave - distance(w.xz,uOrigin.xz) - w.y*.35 + (h21(cell)-.5)*190.;
}
`
const CLAY = /* glsl */`
float checker(){ vec2 c=floor(gl_FragCoord.xy/(5.*uPx)); return mod(c.x+c.y,2.); }
vec3 clay(float b){
  float l=b*b*1.35;
  vec3 c=mix(vec3(.13,.13,.17),vec3(.585,.58,.645),smoothstep(0.,.56,l));
  return mix(c,vec3(.985,.985,1.),smoothstep(.5,1.42,l));
}
const vec3 HAZE=vec3(.955,.955,.97), NIGHT=vec3(.040,.043,.040), CYAN=vec3(.227,.780,.961);
vec3 front(vec3 c,float d,float seed){          // the cyan flash: solid, then dithered decay
  float solid=step(0.,d)*step(d,70.);
  float dith=step(70.,d)*step(d,240.)*checker()*step(.35,seed);
  float ahead=step(-90.,d)*step(d,0.)*checker()*step(.7,seed);
  return mix(c,CYAN,max(max(solid,dith),ahead));
}
`

const fetchBuf = async (url, onp) => {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  const total = +r.headers.get('content-length') || 4e6
  const reader = r.body.getReader(), chunks = []
  let n = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value); n += value.length; onp?.(Math.min(1, n / total))
  }
  const out = new Uint8Array(n)
  let o = 0
  for (const c of chunks) { out.set(c, o); o += c.length }
  return new Response(new Blob([out]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

export async function createCity(canvas, base, onProgress) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace // colours above are authored in display space
  const tl = new THREE.TextureLoader()
  const [buf, light, mask, streets] = await Promise.all([
    fetchBuf(base + 'city/city.dat', onProgress),
    tl.loadAsync(base + 'city/ground.webp'),
    tl.loadAsync(base + 'city/mask.webp'),
    fetch(base + 'city/streets.json').then(r => r.json()),
  ])
  for (const t of [light, mask]) { t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace }

  const [nv, ni, nl] = new Uint32Array(buf, 0, 3)
  let off = 12
  const verts = new THREE.InterleavedBuffer(new Int16Array(buf, off, nv * 4), 4); off += nv * 8
  const index = new Uint32Array(buf, off, ni); off += ni * 4
  const lverts = new THREE.InterleavedBuffer(new Int16Array(buf, off, nl * 4), 4)

  const u = {
    uWave: { value: -400 }, uTime: { value: 0 }, uPx: { value: 1 },
    uOrigin: { value: new THREE.Vector3(-50, 0, 0) }, uFog: { value: new THREE.Vector2(1500, 3300) },
    uLight: { value: light }, uMask: { value: mask }, uH: { value: 800 },
  }
  const scene = new THREE.Scene()
  const root = new THREE.Group(); root.scale.setScalar(.1); root.updateMatrixWorld(); scene.add(root)
  const mat = (vertexShader, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, ...o })
  const add = (obj, parent = scene) => { obj.frustumCulled = false; parent.add(obj); return obj }

  // --- buildings
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(verts, 3, 0))
  g.setAttribute('bake', new THREE.InterleavedBufferAttribute(verts, 1, 3))
  g.setIndex(new THREE.BufferAttribute(index, 1))
  add(new THREE.Mesh(g, mat(
    `attribute float bake; varying vec3 vW; varying float vB,vD;
     void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vB=bake/255.; vec4 m=viewMatrix*w; vD=-m.z; gl_Position=projectionMatrix*m; }`,
    WAVE + CLAY + `uniform vec2 uFog; varying vec3 vW; varying float vB,vD;
     void main(){
       float d=behind(vW), f=smoothstep(uFog.x,uFog.y,vD);
       vec3 c=mix(clay(vB),HAZE,f);
       vec3 n=NIGHT+vB*vB*vec3(.030,.034,.036)*(1.-f);
       float seed=h21(floor(vW.xz/38.)+7.);
       c=front(mix(c,n,step(0.,d)),d,seed);
       gl_FragColor=vec4(c,1.);
     }`, { polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 })), root)

  // --- wireframe: only fragments of edges are "known" at any time, they glimmer in and out
  const lg = new THREE.BufferGeometry()
  lg.setAttribute('position', new THREE.InterleavedBufferAttribute(lverts, 3, 0))
  const wire = add(new THREE.LineSegments(lg, mat(
    `varying vec3 vW; varying float vD; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 m=viewMatrix*w; vD=-m.z; gl_Position=projectionMatrix*m; }`,
    WAVE + `uniform vec2 uFog; varying vec3 vW; varying float vD;
     void main(){
       float d=behind(vW); if(d<40.) discard;
       vec3 q=floor(vW/vec3(9.,7.,9.));
       float s=h21(q.xz+q.y*3.7), t=h21(q.zx+floor(uTime*(1.5+s*3.))*.37);
       float a=.13+.62*step(.58,s)*step(.18,t);
       a*=1.-smoothstep(uFog.x*.7,uFog.y,vD);
       a+=.5*(1.-smoothstep(0.,500.,d));
       gl_FragColor=vec4(vec3(.93,.95,.95)*a,a);
     }`, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), root)

  // --- ground
  const plane = new THREE.PlaneGeometry(4800, 4800).rotateX(-Math.PI / 2)
  add(new THREE.Mesh(plane, mat(
    `varying vec2 vUv; varying vec3 vW; varying float vD; void main(){ vUv=uv; vW=position; vec4 m=viewMatrix*vec4(position,1.); vD=-m.z; gl_Position=projectionMatrix*m; }`,
    WAVE + CLAY + `uniform vec2 uFog; uniform sampler2D uLight,uMask; varying vec2 vUv; varying vec3 vW; varying float vD;
     void main(){
       float l=texture2D(uLight,vUv).r, m=texture2D(uMask,vUv).r, f=smoothstep(uFog.x,uFog.y,vD);
       float water=1.-smoothstep(.15,.4,m), road=smoothstep(.55,.72,m);
       vec3 c=clay(l); c=mix(c,c*vec3(.80,.815,.85),water); c=mix(c,c*.955,road);
       c=mix(c,HAZE,f);
       float d=behind(vec3(vW.x,0.,vW.z));
       vec2 gp=abs(fract(vW.xz/60.)-.5); float dotg=1.-smoothstep(.0,.035,length(gp));
       vec3 n=NIGHT*mix(1.,.55,water)+(road*.045+dotg*.22*(1.-water))*(1.-f);
       gl_FragColor=vec4(front(mix(c,n,step(0.,d)),d,h21(floor(vW.xz/38.)+7.)),1.);
     }`, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 })))

  // --- traffic: packets running along the real street and L-track centrelines
  const A = [], C = [], S = []
  for (const { k, p } of streets) for (let i = 0; i + 3 < p.length; i += 2) {
    const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (L < 45) continue
    const y = k === 'r' ? 8 : 2
    for (let j = 0; j < Math.min(6, Math.ceil(L / 70)); j++) {
      A.push(p[i], y, -p[i + 1]); C.push(p[i + 2], y, -p[i + 3]); S.push(Math.random(), (k === 'r' ? 34 : 14 + Math.random() * 10) / L, k === 'r' ? 1 : 0)
    }
  }
  const pg = new THREE.BufferGeometry()
  pg.setAttribute('position', new THREE.Float32BufferAttribute(A, 3))
  pg.setAttribute('to', new THREE.Float32BufferAttribute(C, 3))
  pg.setAttribute('s', new THREE.Float32BufferAttribute(S, 3))
  add(new THREE.Points(pg, mat(
    WAVE + `attribute vec3 to,s; uniform float uH; varying float vK,vN;
     void main(){ vec3 p=mix(position,to,fract(s.x+uTime*s.y)); vN=step(0.,behind(p)); vK=s.z;
       vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp((5.+s.z*4.)*uH/-m.z,1.5*uPx,4.*uPx); }`,
    `varying float vK,vN; void main(){ vec3 day=mix(vec3(.13),vec3(.227,.78,.961)*.92,vK), night=mix(vec3(.85),vec3(.227,.78,.961),vK); gl_FragColor=vec4(mix(day,night,vN),1.); }`)))

  // --- ctOS mesh: cyan links between tower tops, a few at a time, some fanning wildly for an instant
  const tops = [[-660, 527, 533], [532, 346, -197], [125, 415, -595], [-329, 184, 687], [-94, 179, -496], [365, 141, -775], [-602, 80, -556],
    [-323, 70, -36], [-927, 60, 535], [464, 40, 414], [265, 120, -684], [510, 95, -1408], [-1028, 70, 116], [-18, 45, 803], [-9, 62, 619], [70, 210, 150],
    [260, 190, -330], [-480, 230, 60], [-560, 150, 260], [-200, 160, 300]]
  const links = []
  tops.forEach((a, i) => tops.map((b, j) => [Math.hypot(a[0] - b[0], a[2] - b[2]), j]).sort((x, y) => x[0] - y[0]).slice(1, 5).forEach(([, j]) => { if (i < j || Math.random() < .3) links.push([i, j]) }))
  const np = [], ns = []
  links.forEach(([i, j]) => { const r = Math.random(); np.push(...tops[i], ...tops[j]); ns.push(r, 0, r, 1) })
  const ng = new THREE.BufferGeometry()
  ng.setAttribute('position', new THREE.Float32BufferAttribute(np, 3)); ng.setAttribute('s', new THREE.Float32BufferAttribute(ns, 2))
  add(new THREE.LineSegments(ng, mat(
    `attribute vec2 s; varying vec2 vS; varying vec3 vW; void main(){ vS=s; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    WAVE + `varying vec2 vS; varying vec3 vW;
     void main(){ float d=uWave-distance(vW.xz,uOrigin.xz); if(d<0.) discard;
       float ph=fract(uTime*.11+vS.x*7.), on=step(ph,.72), head=fract(uTime*(.25+vS.x*.4)+vS.x);
       float a=on*(.45+.55*smoothstep(.12,0.,abs(vS.y-head)));
       gl_FragColor=vec4(vec3(.227,.78,.961)*a,a); }`, { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })))

  // --- camera
  const cam = new THREE.PerspectiveCamera(38, 1, 25, 9000)
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), v = new THREE.Vector3(), clear = new THREE.Color()
  let W = 1, H = 1, R = 0
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = devicePixelRatio
    if (w === W && h === H && dpr === R) return // a phone toolbar moving is not a resize
    W = w; H = h; R = dpr
    const px = Math.min(devicePixelRatio, 2) * (W * H * Math.min(devicePixelRatio, 2) ** 2 > 6e6 ? .8 : 1)
    renderer.setPixelRatio(px); renderer.setSize(W, H, false); u.uPx.value = px; u.uH.value = H * px
    cam.aspect = W / H; cam.fov = W < H ? 54 : 38; cam.updateProjectionMatrix()
  }
  resize(); addEventListener('resize', resize)

  return {
    u, wire,
    /** v = [px,py,pz, tx,ty,tz] */
    view(k, mx = 0, my = 0) {
      pos.set(k[0], k[1], k[2]); look.set(k[3], k[4], k[5]); cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(look)
      cam.translateX(mx * 26); cam.translateY(-my * 16); cam.lookAt(look)
    },
    /** world -> css px, null when behind the camera */
    project(p) { v.set(p[0], p[1], p[2]).project(cam); return v.z > 1 ? null : [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H] },
    render(t) {
      u.uTime.value = t
      const n = Math.min(1, Math.max(0, (u.uWave.value - 1500) / 500)) // sky follows the wave
      clear.setRGB(.955 + (.04 - .955) * n, .955 + (.043 - .955) * n, .97 + (.04 - .97) * n)
      renderer.setClearColor(clear); renderer.render(scene, cam)
    },
  }
}
