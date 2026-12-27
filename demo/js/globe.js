// ============ 地球仪: 卫星纹理 + 国界 + 中国整体染红 ============
(function () {
  const LNG = 105, LAT = 33, rad = Math.PI / 180;
  // three.js 球面 UV: 经度 L 朝向镜头需 rotation.y = -(L+90)°; 纬度 B 居中需 rotation.x = +B°
  const RY = -(LNG + 90) * rad, RX = LAT * rad;
  let renderer, scene, camera, earth, box, busy = false, live = true, t0 = performance.now();

  function paint(img) {
    const c = document.createElement("canvas"), W = c.width = 4096, H = c.height = 2048, g = c.getContext("2d");
    const X = p => (p[0] + 180) / 360 * W, Y = p => (90 - p[1]) / 180 * H;
    const trace = (rs, close) => { g.beginPath(); rs.forEach(r => { r.forEach((p, i) => i ? g.lineTo(X(p), Y(p)) : g.moveTo(X(p), Y(p))); if (close) g.closePath(); }); };
    const G = window.TB_GEO.globe;
    g.drawImage(img, 0, 0, W, H);
    trace(G.borders); g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.6; g.stroke();
    // 中国范围内先还原底图再染红, 保留地形明暗
    g.save(); trace(G.china, true); g.clip(); g.drawImage(img, 0, 0, W, H);
    g.fillStyle = "rgba(226,18,28,.78)"; g.fillRect(0, 0, W, H); g.restore();
    trace(G.china, true); g.strokeStyle = "#ff5a4d"; g.lineWidth = 3; g.stroke();
    return c;
  }

  function init() {
    box = document.getElementById("globe-canvas");
    const T = window.THREE;
    if (!T) { box.textContent = "3D 引擎加载失败，点击进入地图"; box.onclick = enter; return; }
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    box.appendChild(renderer.domElement);
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(40, 1, 0.01, 50);
    const mat = new T.MeshPhongMaterial({ shininess: 14, specular: 0x24344a });
    earth = new T.Mesh(new T.SphereGeometry(1, 96, 96), mat);
    earth.rotation.set(RX, RY, 0);
    scene.add(earth);
    const img = new Image();
    img.onload = () => { const tx = new T.CanvasTexture(paint(img)); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; mat.map = tx; mat.needsUpdate = true; };
    img.src = "assets/earth-blue-marble.jpg";
    // 大气边缘光
    scene.add(new T.Mesh(new T.SphereGeometry(1.13, 64, 64), new T.ShaderMaterial({
      transparent: true, side: T.BackSide, blending: T.AdditiveBlending, depthWrite: false,
      vertexShader: "varying vec3 n; void main(){ n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: "varying vec3 n; void main(){ float i=pow(max(0.,.72-dot(n,vec3(0.,0.,1.))),4.5); gl_FragColor=vec4(.32,.58,1.,1.)*i*.9; }"
    })));
    const sun = new T.DirectionalLight(0xffffff, 2.6); sun.position.set(-2.2, 1.8, 3); scene.add(sun);
    scene.add(new T.AmbientLight(0x8899bb, 0.9));
    size(); addEventListener("resize", size);
    box.addEventListener("click", enter);
    loop();
  }
  function size() {
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h); camera.aspect = w / h;
    camera.userData.z = 1.16 / (Math.tan(20 * rad) * Math.min(1, w / h)); // 让球体刚好容纳在屏宽内
    if (!busy) camera.position.z = camera.userData.z;
    camera.updateProjectionMatrix();
  }
  function loop() {
    if (!live) return;
    requestAnimationFrame(loop);
    if (!busy) earth.rotation.y = RY + Math.sin((performance.now() - t0) / 3800) * 0.38; // 小幅摆动, 中国始终在正面
    renderer.render(scene, camera);
  }
  function enter() {
    if (busy) return; busy = true;
    const scr = document.getElementById("screen-globe"), done = () => {
      window.TB_UI.show("screen-china"); scr.style.opacity = ""; busy = false; live = false;
    };
    if (!renderer) return done();
    const s = performance.now(), y0 = earth.rotation.y, z0 = camera.position.z, D = 1500;
    scr.classList.add("diving");
    (function step() {
      const k = Math.min(1, (performance.now() - s) / D), e = k * k * (3 - 2 * k);
      earth.rotation.y = y0 + (RY - y0) * Math.min(1, e * 1.6);
      camera.position.z = z0 + (1.75 - z0) * e;
      if (k > 0.75) scr.style.opacity = 1 - (k - 0.75) * 4;
      k < 1 ? requestAnimationFrame(step) : (scr.classList.remove("diving"), done());
    })();
  }
  window.TB_GLOBE = { init, resume() { if (!live && renderer) { live = true; size(); loop(); } } };
})();
