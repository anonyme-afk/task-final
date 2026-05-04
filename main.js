// main.js
// Initialise tout + gère les événements globaux (clics, clavier, touches)

window.addEventListener("DOMContentLoaded", () => {

  // ===== ÉTOILES EN ARRIÈRE-PLAN =====
  const starsCanvas = document.getElementById("stars-canvas");
  const starsCtx    = starsCanvas.getContext("2d");
  starsCanvas.width  = window.innerWidth;
  starsCanvas.height = window.innerHeight;

  const stars = Array.from({ length: 220 }, () => ({
    x: Math.random() * starsCanvas.width,
    y: Math.random() * starsCanvas.height,
    r: Math.random() * 1.3 + 0.2,
    alpha: Math.random() * 0.6 + 0.1,
    speed: Math.random() * 0.004 + 0.001
  }));

  function drawStars(time) {
    starsCtx.clearRect(0, 0, starsCanvas.width, starsCanvas.height);
    starsCtx.fillStyle = "#ffffff";
    starsCtx.beginPath();
    stars.forEach(s => {
      s.alpha += Math.sin(time * s.speed) * 0.003;
      s.alpha  = Math.max(0.05, Math.min(0.85, s.alpha));
      
      // We can't batch arcs with different alphas easily in one path, 
      // but we can use globalAlpha, which is much faster than string parsing rgba()
      starsCtx.globalAlpha = s.alpha;
      starsCtx.beginPath();
      starsCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      starsCtx.fill();
    });
    starsCtx.globalAlpha = 1.0;
    requestAnimationFrame(drawStars);
  }
  requestAnimationFrame(drawStars);

  function resizeStarsCanvas() {
    starsCanvas.width  = window.innerWidth;
    starsCanvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resizeStarsCanvas);

  // ===== INIT GLOBE =====
  GlobeModule.init();

  // ===== ACTIVER LA SCÈNE 0 =====
  document.getElementById(SCENES[0].id).classList.add("active");
  const navCounterInit = document.getElementById("nav-counter");
  if (navCounterInit) {
    navCounterInit.textContent = `1 / ${SCENES.length}`;
  }
  const prevBtnInit = document.getElementById("nav-prev");
  if (prevBtnInit) {
    prevBtnInit.style.opacity = "0.3";
    prevBtnInit.style.pointerEvents = "none";
  }
  SCENES[0].onEnter && SCENES[0].onEnter();

  // ===== CLAVIER : flèche droite / barre espace pour avancer =====
  document.addEventListener("keydown", e => {
    if (e.key === "ArrowRight" || e.key === " ") TransitionsModule.next();
    if (e.key === "ArrowLeft")                    TransitionsModule.prev();
  });

  // ===== CLIC SUR L'INTRO (scène 0 uniquement) pour commencer =====
  const introContent = document.querySelector(".intro-content");
  if (introContent) {
    introContent.addEventListener("click", () => {
      if (TransitionsModule.getCurrent() === 0) {
        TransitionsModule.next();
      }
    });
  }

  // Click on the entire document can also advance scene 0, if not interacting with UI
  document.addEventListener("click", (e) => {
    // Only applies to scene 0
    if (TransitionsModule.getCurrent() === 0) {
      if (!e.target.closest('.nav-controls') && !e.target.closest('.intro-content')) {
        TransitionsModule.next();
      }
    }
  });

  // ===== CLIC SUR LE TEXTE D'INDICATION =====
  const hintText = document.getElementById("hint-text");
  if (hintText) {
    hintText.addEventListener("click", () => {
      TransitionsModule.next();
    });
  }
  // ===== BOUTONS DE NAVIGATION =====
  const prevBtn = document.getElementById("nav-prev");
  const nextBtn = document.getElementById("nav-next");
  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      TransitionsModule.prev();
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      TransitionsModule.next();
    });
  }

  // ===== SWIPE MOBILE =====
  let touchStartX = 0;
  let touchStartY = 0;
  document.addEventListener("touchstart", e => {
    // Ne pas déclencher si l'utilisateur commence sur le canvas (car c'est pour l'OrbitControls)
    if (e.target.tagName.toLowerCase() === 'canvas') return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  });
  document.addEventListener("touchend", e => {
    if (e.target.tagName.toLowerCase() === 'canvas') return;
    if (touchStartX === 0 && touchStartY === 0) return; // Not started by valid touch

    const diffX = touchStartX - e.changedTouches[0].clientX;
    const diffY = Math.abs(touchStartY - e.changedTouches[0].clientY);

    // Ensure it's mostly a horizontal swipe, not vertical scrolling
    if (Math.abs(diffX) > 50 && diffY < 50) {
      if (diffX > 0) TransitionsModule.next();
      else           TransitionsModule.prev();
    }
    
    touchStartX = 0;
    touchStartY = 0;
  });

});
