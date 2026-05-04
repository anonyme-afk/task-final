// arrows.js
// Gère le rendu et l'animation des flèches SVG par-dessus le globe

const ArrowsModule = (() => {

  const svg = document.getElementById("arrow-svg");
  const clickZone = document.getElementById("arrow-click-zone");
  let currentArrow = null;
  let currentConfig = null;
  let currentTargetLat = 0;
  let currentTargetLon = 0;
  let onClickCallback = null;
  let arrowPath = null;
  let labelEl = null;
  let animId = null;

  // Calcule un point d'origine hors du globe (en pixel screen)
  // selon la position du panneau (gauche ou droite)
  function getArrowOrigin(panelSide) {
    if (panelSide === "right") {
      // La flèche vient du panneau droit
      return {
        x: window.innerWidth * 0.62,
        y: window.innerHeight * 0.5
      };
    } else {
      // La flèche vient du panneau gauche
      return {
        x: window.innerWidth * 0.38,
        y: window.innerHeight * 0.5
      };
    }
  }

  // Dessine une flèche courbe de (x1,y1) vers (x2,y2)
  function buildCurvedPath(x1, y1, x2, y2) {
    const cpx = (x1 + x2) / 2 + (y2 - y1) * 0.3;
    const cpy = (y1 + y2) / 2 - (x2 - x1) * 0.3;
    return `M ${x1} ${y1} Q ${cpx} ${cpy} ${x2} ${y2}`;
  }

  function showArrow(config, targetLat, targetLon, panelSide, onClickCb) {
    // Efface l'ancienne flèche
    hideArrow();

    if (!config) return;

    currentConfig    = config;
    currentTargetLat = targetLat;
    currentTargetLon = targetLon;
    onClickCallback  = onClickCb;

    // Crée le path SVG
    arrowPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    arrowPath.setAttribute("fill", "none");
    arrowPath.setAttribute("stroke", config.color);
    arrowPath.setAttribute("stroke-width", "3");
    arrowPath.setAttribute("marker-end", config.markerEnd);
    arrowPath.setAttribute("filter", config.glowFilter);
    arrowPath.setAttribute("stroke-linecap", "round");
    svg.appendChild(arrowPath);

    // Mise à jour initiale de la position
    updateArrowPosition();

    // Animation d'apparition : tracé progressif (dash draw)
    if (config.animateDashDraw) {
      const len = arrowPath.getTotalLength ? arrowPath.getTotalLength() : 300;
      arrowPath.style.strokeDasharray  = len;
      arrowPath.style.strokeDashoffset = len;
      gsap.to(arrowPath, {
        strokeDashoffset: 0,
        duration: 0.8,
        ease: "power2.out",
        onComplete: () => {
          // Active la zone cliquable
          showClickZone();
        }
      });
    } else {
      showClickZone();
    }
  }

  // Met à jour la position de la flèche en temps réel (pendant la rotation du globe)
  function updateArrowPosition() {
    if (!arrowPath || !currentConfig) return;

    if (currentConfig.type === "hemisphere-north") {
      const info = GlobeModule.getGlobeScreenInfo();
      arrowPath.setAttribute("opacity", "1");
      if (clickZone) clickZone.classList.add("visible");
      
      const r = info.r;
      const d = `M ${info.cx - r} ${info.cy} A ${r} ${r} 0 0 1 ${info.cx + r} ${info.cy}`;
      arrowPath.setAttribute("d", d);
      
      if (clickZone) {
         clickZone.style.left = (info.cx + r) + "px";
         clickZone.style.top = info.cy + "px";
      }
      return;
    }

    if (currentConfig.type === "hemisphere-south") {
      const info = GlobeModule.getGlobeScreenInfo();
      arrowPath.setAttribute("opacity", "1");
      if (clickZone) clickZone.classList.add("visible");
      
      const r = info.r;
      const d = `M ${info.cx - r} ${info.cy} A ${r} ${r} 0 0 0 ${info.cx + r} ${info.cy}`;
      arrowPath.setAttribute("d", d);
      
      if (clickZone) {
         clickZone.style.left = (info.cx + r) + "px";
         clickZone.style.top = info.cy + "px";
      }
      return;
    }

    const screen = GlobeModule.project3DToScreen(currentTargetLat, currentTargetLon);

    if (!screen.visible) {
      arrowPath.setAttribute("opacity", "0");
      if (clickZone) clickZone.classList.remove("visible");
      return;
    }

    arrowPath.setAttribute("opacity", "1");

    // Décide de quel côté vient la flèche
    const panelSide = screen.x > window.innerWidth / 2 ? "left" : "right";
    const origin = getArrowOrigin(panelSide);

    // The user wants a big arc of a circle. We can increase the offset to make it a more pronounced curve.
    const cpx = (origin.x + screen.x) / 2 + (screen.y - origin.y) * 0.5;
    const cpy = (origin.y + screen.y) / 2 - (screen.x - origin.x) * 0.5;
    const d = `M ${origin.x} ${origin.y} Q ${cpx} ${cpy} ${screen.x} ${screen.y}`;
    arrowPath.setAttribute("d", d);

    // Position de la zone cliquable
    if (clickZone) {
      clickZone.style.left = screen.x + "px";
      clickZone.style.top  = screen.y + "px";
    }
  }

  // Affiche l'icône de la flèche cliquable (le gros pointeur rouge animé)
  function showClickZone() {
    clickZone.innerHTML = `
      <svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"
           style="animation: arrowBounce 1.2s ease-in-out infinite;">
        <!-- Cercle pulsant -->
        <circle cx="30" cy="30" r="24" fill="rgba(239,68,68,0.15)"
                style="animation: pulseRing 1.5s ease-out infinite;"/>
        <!-- Flèche pointant vers le bas -->
        <path d="M30 10 L30 40 M18 28 L30 42 L42 28"
              stroke="${currentConfig.color}" stroke-width="3"
              stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      </svg>
    `;
    if (clickZone) {
      clickZone.classList.add("visible");
      clickZone.onclick = () => {
        if (onClickCallback) onClickCallback();
      };
    }
  }

  function hideArrow() {
    if (arrowPath)  { arrowPath.remove();  arrowPath = null; }
    if (clickZone) {
      clickZone.classList.remove("visible");
      clickZone.innerHTML = "";
      clickZone.onclick = null;
    }
    currentConfig = null;
  }

  return { showArrow, hideArrow, updateArrowPosition };

})();
