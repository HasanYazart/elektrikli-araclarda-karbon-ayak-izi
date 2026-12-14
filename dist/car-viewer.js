(function () {
  "use strict";

  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const homeView = { yaw: 0.715, pitch: 0.09, scale: 1.04, focusX: 0, focusZ: .125 };
  const partViews = {
    body: { yaw: 1.18, pitch: 0.20, scale: 1.1 },
    motor: { yaw: 0.65, pitch: 0.51, scale: 1.2, focusZ: .32 },
    battery: { yaw: 1.24, pitch: 0.65, scale: 1.07 },
    cabin: { yaw: 1.02, pitch: 0.66, scale: 1.10 },
    wheels: { yaw: 1.46, pitch: 0.16, scale: 1.08, focusX: .14 },
    charge: { yaw: 2.19, pitch: 0.22, scale: 1.10, focusX: .13, focusZ: -.15 },
  };

  // The light cards appear as long reflections along the curved paint and glass.
  function studioEnvironment(T, renderer) {
    const studio = new T.Scene();
    studio.background = new T.Color(0.20, 0.24, 0.29);
    const geometry = new T.PlaneGeometry();
    function card(x, y, z, width, height, r, g, b) {
      const material = new T.MeshBasicMaterial({ color: new T.Color(r, g, b), side: T.DoubleSide });
      const panel = new T.Mesh(geometry, material);
      panel.position.set(x, y, z);
      panel.lookAt(0, 0, 0);
      panel.scale.set(width, height, 1);
      studio.add(panel);
    }
    card(0, -8, 0, 28, 28, 0.10, 0.11, 0.10);
    card(-1, 8, -1, 10, 7, 0.78, 0.85, 1.02);
    card(7, 3.8, 1, 13, 1.8, 2.9, 2.92, 2.94);
    card(7, 1.5, -5, 12, 0.8, 1.45, 1.43, 1.41);
    card(-6, 3.1, -3, 10, 2.5, 1.12, 1.35, 1.64);
    card(-1, 2.6, 9, 7.6, 2.1, 1.32, 1.34, 1.38);
    card(2, 0.45, -9, 11, 1.5, 0.045, 0.065, 0.07);
    card(8, -0.5, 0, 13, 1.5, 0.055, 0.075, 0.08);
    const generator = new T.PMREMGenerator(renderer);
    try {
      return generator.fromScene(studio, 0.035, 0.1, 40);
    } finally {
      generator.dispose();
      studio.children.forEach(panel => panel.material.dispose());
      geometry.dispose();
    }
  }

  // Bake a soft underbody shadow and four tighter tyre contact patches in metres.
  function contactShadow(T) {
    const w = 144, h = 256;
    const pixels = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const x = ((i + 0.5) / w - 0.5) * 4.6;
        const z = ((j + 0.5) / h - 0.5) * 7.3;
        const underbody = Math.exp(-Math.pow(x / 0.98, 4) - Math.pow(z / 1.98, 4));
        const diffuse = Math.exp(-Math.pow((x + 0.10) / 1.31, 2) - Math.pow((z - 0.10) / 2.3, 2));
        const tyre = Math.exp(-Math.pow((Math.abs(x) - 0.80) / 0.18, 2) - Math.pow((Math.abs(z) - 1.36) / 0.32, 2));
        const index = (j * w + i) * 4;
        pixels[index] = pixels[index + 1] = pixels[index + 2] = 255;
        const edge = clamp((2.30 - Math.abs(x)) / 0.66, 0, 1) * clamp((3.65 - Math.abs(z)) / 0.7, 0, 1);
        pixels[index + 3] = Math.round(255 * edge * clamp(0.47 * underbody + 0.24 * diffuse + 0.69 * tyre, 0, 0.9));
      }
    }
    const texture = new T.DataTexture(pixels, w, h, T.RGBAFormat);
    texture.magFilter = texture.minFilter = T.LinearFilter;
    texture.needsUpdate = true;
    const material = new T.MeshBasicMaterial({
      map: texture, color: 0x0e1112, transparent: true, depthWrite: false, toneMapped: false,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(4.6, 7.3), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0;
    mesh.renderOrder = -2;
    return mesh;
  }

  function mount(canvas, callbacks = {}) {
    const T = window.THREE;
    if (!T || !window.CarMesh || !canvas) {
      callbacks.onUnavailable?.();
      return null;
    }
    let renderer, environment, resizeObserver, car, frameId = 0, disposed = false;
    const handlers = new AbortController();
    const scene = new T.Scene();
    const oldTouchAction = canvas.style.touchAction;
    function destroy() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frameId);
      handlers.abort();
      resizeObserver?.disconnect();
      canvas.style.touchAction = oldTouchAction;
      const resources = new Set();
      scene.traverse(node => {
        if (node.geometry) resources.add(node.geometry);
        for (const mat of [].concat(node.material || [])) {
          resources.add(mat);
          for (const value of Object.values(mat)) if (value?.isTexture) resources.add(value);
        }
      });
      for (const resource of resources) resource.dispose();
      environment?.dispose();
      renderer?.dispose();
    }
    function unavailable() {
      if (disposed) return;
      destroy();
      callbacks.onUnavailable?.();
    }
    try {
      renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
      renderer.setClearColor(0, 0);
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      environment = studioEnvironment(T, renderer);
      scene.environment = environment.texture;
      scene.add(new T.HemisphereLight(0xe8f1ff, 0xa8a79f, 0.67));
      const key = new T.DirectionalLight(0xfff4e1, 1.85);
      key.position.set(3, 6, 4);
      const rim = new T.DirectionalLight(0xdce8ff, 1.12);
      rim.position.set(-4, 3, -2);
      scene.add(key, rim, contactShadow(T));
      car = window.CarMesh.create(T);
      scene.add(car.root);
    } catch (error) {
      console.warn("3B araç görüntüleyicisi açılamadı.", error);
      unavailable();
      return null;
    }

    const camera = new T.PerspectiveCamera(13.5, 1, 0.08, 100);
    const state = { ...homeView, hood: 0, battery: 0, cabin: 0, charge: 0, cutaway: 0 };
    const target = { ...state };
    const pose = { hood: 0, battery: 0, cabin: 0, charge: 0, cutaway: 0 };
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const meshes = [];
    car.root.traverse(node => { if (node.isMesh) meshes.push(node); });
    const ray = new T.Raycaster();
    const ndc = new T.Vector2();
    const cameraAxis = new T.Vector3();
    const right = new T.Vector3();
    const up = new T.Vector3();
    const center = new T.Vector3();
    const point = new T.Vector3();
    let width = 0, height = 0, lastFrame = 0, firstPose = true;
    const smoothstep = x => x * x * (3 - 2 * x);

    function fitCamera() {
      const { yaw, pitch } = state;
      cameraAxis.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      up.crossVectors(cameraAxis, right);
      center.set(state.focusX, 0.735 + 0.17 * pose.hood, state.focusZ);
      const tanV = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      const tanH = tanV * camera.aspect;
      let distance = 4.95;
      function include(x, y, z) {
        point.set(x, y, z).sub(center);
        const depth = point.dot(cameraAxis);
        distance = Math.max(distance, depth + Math.abs(point.dot(right)) / (tanH * 0.88),
          depth + Math.abs(point.dot(up)) / (tanV * 0.84));
      }
      // Follow the actual silhouette instead of the empty upper corners of its bounding box.
      for (const side of [-1, 1]) {
        for (const end of [-1, 1]) {
          include(side * 0.92, 0.3, end * 2.23);
          include(side * 0.87, 0.88, end * 2.12);
          include(side * 0.71, 1.46, end * 0.85);
          include(side * 0.88, 0, end * 1.40);
        }
        include(side * 0.75, 0.92 + pose.hood * 0.98, 1.28);
        include(side * 0.88, 0.40, 2.21);
      }
      const scale = camera.aspect < 1.7 ? Math.min(state.scale, 1.24) : state.scale;
      camera.position.copy(center).addScaledVector(cameraAxis, distance / scale);
      camera.lookAt(center);
      camera.updateMatrixWorld();
    }
    function taggedPart(mesh) {
      for (let node = mesh; node; node = node.parent) {
        const part = node.userData.part;
        if (Object.hasOwn(partViews, part)) return part;
      }
      return null;
    }
    function solid(hit) {
      const mat = Array.isArray(hit.object.material) ? hit.object.material[hit.face.materialIndex] : hit.object.material;
      if (!mat || !mat.visible || (mat.transparent && mat.opacity < 0.40)) return false;
      for (let node = hit.object; node; node = node.parent) if (!node.visible) return false;
      return true;
    }
    function nearest(x, y) {
      ndc.set(x, y);
      ray.setFromCamera(ndc, camera);
      return ray.intersectObjects(meshes, false).find(solid);
    }

    function draw(now) {
      frameId = 0;
      if (disposed || !width || !height) return;
      const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.08) : 1 / 60;
      lastFrame = now;
      const alpha = reducedMotion.matches ? 1 : 1 - Math.exp(-13 * dt);
      let active = false, poseChanged = firstPose;
      for (const k of Object.keys(state)) {
        if (state[k] === target[k]) continue;
        const delta = target[k] - state[k];
        state[k] = Math.abs(delta) < 0.001 ? target[k] : state[k] + delta * alpha;
        if (k in pose) poseChanged = true;
        if (state[k] !== target[k]) active = true;
      }
      if (poseChanged) {
        for (const k of Object.keys(pose)) pose[k] = smoothstep(state[k]);
        car.update(pose);
        firstPose = false;
      }
      fitCamera();
      renderer.render(scene, camera);
      if (active) requestDraw();
      else lastFrame = 0;
    }
    function requestDraw() {
      if (!disposed && !frameId) frameId = requestAnimationFrame(draw);
    }
    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.round(rect.width);
      height = Math.round(rect.height);
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      requestDraw();
    }
    function aim(view) {
      const angle = view.yaw - target.yaw;
      target.yaw += Math.atan2(Math.sin(angle), Math.cos(angle));
      target.pitch = view.pitch;
      target.scale = view.scale;
      target.focusX = view.focusX ?? 0;
      target.focusZ = view.focusZ ?? 0;
    }
    function select(part) {
      if (part !== "all" && !Object.hasOwn(partViews, part)) return;
      target.hood = Number(part === "motor");
      target.battery = Number(part === "battery");
      target.cabin = Number(part === "cabin");
      target.charge = Number(part === "charge");
      aim(partViews[part] || homeView);
      requestDraw();
    }
    function orbit(dx, dy) {
      target.yaw += dx;
      target.pitch = clamp(target.pitch + dy, 0.09, 1.17);
      requestDraw();
    }
    function zoom(factor) {
      if (!Number.isFinite(factor) || factor <= 0) return;
      target.scale = clamp(target.scale * factor, 0.69, 1.7);
      requestDraw();
    }
    function home() {
      aim(homeView);
      requestDraw();
    }

    const pointers = new Map();
    let dragged = false;
    function pinchDistance() {
      const [a, b] = pointers.values();
      return Math.max(2, Math.hypot(a.x - b.x, a.y - b.y));
    }
    function pointerDown(event) {
      if (event.button !== 0 || pointers.size >= 2) return;
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY });
      dragged = pointers.size > 1;
    }
    function pointerMove(event) {
      const p = pointers.get(event.pointerId);
      if (!p) return;
      const pinch = pointers.size === 2;
      const oldDistance = pinch ? pinchDistance() : 0;
      const dx = event.clientX - p.x, dy = event.clientY - p.y;
      p.x = event.clientX;
      p.y = event.clientY;
      if (pinch) {
        zoom(pinchDistance() / oldDistance);
      } else {
        if (Math.hypot(p.x - p.startX, p.y - p.startY) > 4) dragged = true;
        if (dragged) orbit(-dx * Math.PI * 1.6 / width, dy * 1.65 / height);
      }
    }
    function pointerEnd(event) {
      if (!pointers.has(event.pointerId)) return;
      const p = pointers.get(event.pointerId);
      const pick = event.type === "pointerup" && !dragged && Math.hypot(event.clientX - p.startX, event.clientY - p.startY) < 6;
      pointers.delete(event.pointerId);
      if (!pick || !callbacks.onPick) return;
      const rect = canvas.getBoundingClientRect();
      const hit = nearest(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
      const part = hit && taggedPart(hit.object);
      if (part) callbacks.onPick(part);
    }
    function wheel(event) {
      if (!event.ctrlKey && !event.metaKey && document.activeElement !== canvas) return;
      event.preventDefault();
      const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
      zoom(Math.exp(-clamp(event.deltaY * units, -160, 160) * 0.0017));
    }
    const keys = {
      ArrowLeft: () => orbit(-Math.PI / 12, 0), ArrowRight: () => orbit(Math.PI / 12, 0),
      ArrowUp: () => orbit(0, 0.10), ArrowDown: () => orbit(0, -0.10),
      "+": () => zoom(1.15), "=": () => zoom(1.15), "-": () => zoom(1 / 1.15), Home: home,
    };
    const options = { signal: handlers.signal };
    canvas.style.touchAction = "none";
    canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); unavailable(); }, options);
    canvas.addEventListener("pointerdown", pointerDown, options);
    canvas.addEventListener("pointermove", pointerMove, options);
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(name, pointerEnd, options);
    canvas.addEventListener("wheel", wheel, { ...options, passive: false });
    canvas.addEventListener("keydown", event => {
      if (event.altKey || event.metaKey || event.ctrlKey || !Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      keys[event.key]();
    }, options);
    if (window.ResizeObserver) {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(canvas);
    }
    window.addEventListener("resize", resize, options);
    resize();
    return {
      select, zoom, home, destroy,
      rotate: direction => orbit(direction * Math.PI / 8, 0),
      setPaint(hex) { car.paint(hex); requestDraw(); },
      configure(settings) { car.configure?.(settings); requestDraw(); },
      setCutaway(value) { target.cutaway = Number(Boolean(value)); requestDraw(); },
    };
  }

  window.CarViewer = Object.freeze({ mount });
})();
