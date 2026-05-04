// globe.js
// Crée et gère le globe 3D avec Three.js

const GlobeModule = (() => {

  let scene, camera, renderer, globe, atmosphere;
  let currentLat = 20, currentLon = 0;
  let targetLat = 20, targetLon = 0;
  let isAnimating = false;
  let autoRotate = true;
  let autoRotateSpeed = 0.003;
  let animFrameId = null;

  // Convertit lat/lon en vecteur 3D sur une sphère de rayon r
  function latLonToVector3(lat, lon, r = 1) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);

    return new THREE.Vector3(
      -(r * Math.sin(phi) * Math.cos(theta)),
      r * Math.cos(phi),
      (r * Math.sin(phi) * Math.sin(theta))
    );
  }

  // Convertit un point 3D sur le globe en coordonnées 2D écran
  function project3DToScreen(lat, lon) {
    const vector = latLonToVector3(lat, lon, 1.02);
    if (GlobeModule.earthGroup) {
        vector.applyEuler(GlobeModule.earthGroup.rotation); // applique la rotation actuelle du globe
    }
    
    // Check if point is on the visible hemisphere relative to camera
    const camDir = new THREE.Vector3().subVectors(camera.position, vector);
    const isVisible = vector.dot(camDir) > 0;

    vector.project(camera);
    return {
      x: (vector.x + 1) / 2 * window.innerWidth,
      y: -(vector.y - 1) / 2 * window.innerHeight,
      visible: isVisible // true si le point est sur la face visible
    };
  }

  // Obtient le centre et le rayon (en pixels) du globe sur l'écran
  function getGlobeScreenInfo() {
    if (!camera) return { cx: window.innerWidth / 2, cy: window.innerHeight / 2, r: 200 };
    
    const centerProj = new THREE.Vector3(0, 0, 0).project(camera);
    
    // Crée un vecteur "haut" par rapport à l'orientation de la caméra
    // Cela nous donne toujours le bord visible exact de la sphère
    const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const edgeWorld = upVec.multiplyScalar(1.08);
    const edgeProj = edgeWorld.project(camera);
    
    const cx = (centerProj.x + 1) / 2 * window.innerWidth;
    const cy = -(centerProj.y - 1) / 2 * window.innerHeight;
    
    // Distance en Y sur l'écran
    const r = Math.abs(edgeProj.y - centerProj.y) / 2 * window.innerHeight;
    
    return { cx, cy, r };
  }

  function init() {
    const canvas = document.getElementById("globe-canvas");

    // SCÈNE
    scene = new THREE.Scene();

    // CAMÉRA
    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 0, 2.8);

    // RENDERER
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    // LUMIÈRES
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.05); // très faible pour le côté nuit
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xffffff, 1.5);
    sunLight.position.set(5, 3, 5);
    scene.add(sunLight);

    // Lumière subtile bleue sur les rebords (simulate atmo scattering on the unlit side)
    const rimLight = new THREE.DirectionalLight(0x4466ff, 0.4);
    rimLight.position.set(-5, 0, -5);
    scene.add(rimLight);

    // TEXTURE TERRE
    const loader = new THREE.TextureLoader();
    const earthTexture = loader.load("https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg");
    const bumpMap = loader.load("https://unpkg.com/three-globe/example/img/earth-topology.png");
    const waterMap = loader.load("https://unpkg.com/three-globe/example/img/earth-water.png");
    const cloudsMap = loader.load("https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_clouds_1024.png");

    // SPHÈRE PRINCIPALE (la Terre)
    // Offset the rotation container so longitude 0 lines up correctly
    const earthGroup = new THREE.Group();
    scene.add(earthGroup);

    const globeGeo = new THREE.SphereGeometry(1, 128, 128); // high poly!
    const globeMat = new THREE.MeshPhongMaterial({
      map: earthTexture,
      bumpMap: bumpMap,
      bumpScale: 0.02,
      specularMap: waterMap,
      specular: new THREE.Color(0x909090),
      shininess: 35
    });
    globe = new THREE.Mesh(globeGeo, globeMat);
    earthGroup.add(globe);

    // NUAGE (Clouds)
    const cloudsGeo = new THREE.SphereGeometry(1.01, 64, 64);
    const cloudsMat = new THREE.MeshPhongMaterial({
      map: cloudsMap,
      transparent: true,
      opacity: 0.8,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const clouds = new THREE.Mesh(cloudsGeo, cloudsMat);
    earthGroup.add(clouds);

    // ATMOSPHÈRE (halo bleu autour du globe pour le réalisme)
    const atmGeo = new THREE.SphereGeometry(1.04, 64, 64);
    const atmMat = new THREE.MeshPhongMaterial({
      color: 0x4488ff,
      transparent: true,
      opacity: 0.15,
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    atmosphere = new THREE.Mesh(atmGeo, atmMat);
    earthGroup.add(atmosphere);

    // HALO EXTERNE (rim glow)
    const haloGeo = new THREE.SphereGeometry(1.15, 64, 64);
    const haloMat = new THREE.MeshPhongMaterial({
      color: 0x2255cc,
      transparent: true,
      opacity: 0.08,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    earthGroup.add(new THREE.Mesh(haloGeo, haloMat));

    // LIGNE DE L'ÉQUATEUR
    const eqPoints = [];
    for (let i = 0; i <= 128; i++) {
      const angle = (i / 128) * Math.PI * 2;
      eqPoints.push(new THREE.Vector3(Math.cos(angle) * 1.005, 0, Math.sin(angle) * 1.005));
    }
    const eqGeo = new THREE.BufferGeometry().setFromPoints(eqPoints);
    const eqMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2 });
    earthGroup.add(new THREE.Line(eqGeo, eqMat));

    // ORBIT CONTROLS
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 1.2;
    controls.maxDistance = 6;
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.autoRotate = false; // We handle custom rotation
    
    // Store globally for animation loop
    GlobeModule.controls = controls;
    GlobeModule.earthGroup = earthGroup;
    GlobeModule.clouds = clouds;
    GlobeModule.highlightGroup = new THREE.Group();
    earthGroup.add(GlobeModule.highlightGroup);

    // Orientation initiale : pointer vers lat=20, lon=0
    setGlobeRotationFromLatLon(20, 0);

    // RESIZE
    window.addEventListener("resize", onResize);

    // LANCER L'ANIMATION
    animate();
  }

  // Applique la rotation de la caméra pour faire face à lat/lon
  function setGlobeRotationFromLatLon(lat, lon) {
    if (!camera || !GlobeModule.controls) return;
    const distance = camera.position.length();
    const targetPos = latLonToVector3(lat, lon, distance);
    camera.position.copy(targetPos);
    GlobeModule.controls.update();
  }

  // Anime la caméra pour aller vers lat/lon en `duration` secondes (GSAP)
  function rotateTo(lat, lon, duration, onComplete) {
    if (!camera || !GlobeModule.controls) return;
    
    // We want to animate the camera's position to targetPos spherically
    const distance = camera.position.length();
    const currentPos = camera.position.clone();
    const targetPos = latLonToVector3(lat, lon, distance);
    
    // Animate using a proxy object for interpolation
    const proxy = { t: 0 };
    gsap.to(proxy, {
      t: 1,
      duration: duration,
      ease: "power3.inOut",
      onUpdate: () => {
        // Spherical linear interpolation (slerp)
        camera.position.copy(currentPos).lerp(targetPos, proxy.t).normalize().multiplyScalar(distance);
        GlobeModule.controls.update();

        // Informe arrows.js de mettre à jour la position de la flèche
        if (typeof ArrowsModule !== 'undefined' && ArrowsModule.updateArrowPosition) {
           ArrowsModule.updateArrowPosition();
        }
      },
      onComplete: () => {
        currentLat = lat;
        currentLon = lon;
        if (onComplete) onComplete();
      }
    });
  }

  function animate() {
    animFrameId = requestAnimationFrame(animate);
    
    if (autoRotate && GlobeModule.controls) {
      GlobeModule.controls.autoRotate = true;
      GlobeModule.controls.autoRotateSpeed = autoRotateSpeed * 100; // OrbitControls speed is around 2.0
    } else if (GlobeModule.controls) {
      GlobeModule.controls.autoRotate = false;
    }
    
    // Animate clouds slightly independently
    if (GlobeModule.clouds) {
        GlobeModule.clouds.rotation.y += 0.0005;
    }
    
    if (GlobeModule.controls) {
        GlobeModule.controls.update(); 
        // Force update SVG line if user is rotating
        if (typeof ArrowsModule !== 'undefined' && ArrowsModule.updateArrowPosition) {
             ArrowsModule.updateArrowPosition();
        }
    }
    
    renderer.render(scene, camera);
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function setAutoRotate(enabled, speed = 0.003) {
    autoRotate = enabled;
    autoRotateSpeed = speed;
  }

  function clearHighlight() {
    if (GlobeModule.highlightGroup) {
      while(GlobeModule.highlightGroup.children.length > 0){ 
          const child = GlobeModule.highlightGroup.children[0];
          GlobeModule.highlightGroup.remove(child); 
          if(child.geometry) child.geometry.dispose();
          if(child.material) {
              if (Array.isArray(child.material)) {
                  child.material.forEach(m => m.dispose());
              } else {
                  child.material.dispose();
              }
          }
      }
    }
  }

  const geoCache = {};

  async function highlightCountry(geoJsonUrl, colorHex) {
    try {
      let data;
      if (geoCache[geoJsonUrl]) {
        data = geoCache[geoJsonUrl];
      } else {
        const res = await fetch(geoJsonUrl);
        data = await res.json();
        geoCache[geoJsonUrl] = data;
      }

      clearHighlight();
      
      const material = new THREE.LineBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0.8,
        linewidth: 2 // WebGL usually keeps this at 1px though
      });

      // Parse standard GeoJSON coordinates
      let coordinates = [];
      if (data.features && data.features.length > 0) {
         coordinates = data.features[0].geometry.coordinates;
         if (data.features[0].geometry.type === 'Polygon') {
             coordinates = [coordinates]; // wrap to match MultiPolygon structure
         }
      } else if (data.geometry) {
         coordinates = data.geometry.coordinates;
         if (data.geometry.type === 'Polygon') {
             coordinates = [coordinates];
         }
      }

      // Generate lines
      coordinates.forEach(polygon => {
        polygon.forEach(ring => {
          const points = [];
          ring.forEach(coord => {
            // coord is [lon, lat]
            const lon = coord[0];
            const lat = coord[1];
            // Radius is slightly > 1 to avoid z-fighting with the globe
            const pos = latLonToVector3(lat, lon, 1.002);
            points.push(pos);
          });
          const geometry = new THREE.BufferGeometry().setFromPoints(points);
          const line = new THREE.Line(geometry, material);
          GlobeModule.highlightGroup.add(line);
        });
      });
    } catch (err) {
      console.error("Error loading country GeoJSON:", err);
    }
  }

  function highlightRegion(type, colorHex) {
    clearHighlight();

    const radius = 1.006;
    let thetaStart, thetaLength;
    if (type === "north") {
      thetaStart = 0;
      thetaLength = Math.PI / 2;
    } else if (type === "south") {
      thetaStart = Math.PI / 2;
      thetaLength = Math.PI / 2;
    } else {
      return;
    }

    // Three.js SphereGeometry args: radius, widthSeg, heightSeg, phiStart, phiLength, thetaStart, thetaLength
    const geometry = new THREE.SphereGeometry(radius, 64, 64, 0, Math.PI * 2, thetaStart, thetaLength);
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const mesh = new THREE.Mesh(geometry, material);
    GlobeModule.highlightGroup.add(mesh);

    // Draw the equator line with stronger opacity
    const eqPoints = [];
    for (let i = 0; i <= 64; i++) {
        const angle = (i / 64) * Math.PI * 2;
        // In this geometry orientation, the equator is at Y=0, X=cos, Z=sin
        eqPoints.push(new THREE.Vector3(radius * Math.cos(angle), 0, radius * Math.sin(angle)));
    }
    const eqGeo = new THREE.BufferGeometry().setFromPoints(eqPoints);
    const eqMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0.8,
        linewidth: 2
    });
    const eqLine = new THREE.Line(eqGeo, eqMat);
    GlobeModule.highlightGroup.add(eqLine);
  }

  return { init, rotateTo, setAutoRotate, project3DToScreen, getGlobeScreenInfo, latLonToVector3, highlightCountry, highlightRegion, clearHighlight };

})();
