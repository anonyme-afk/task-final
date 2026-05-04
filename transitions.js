// transitions.js
// Gère le fondu entre les sections HTML + l'update du globe + des flèches

const TransitionsModule = (() => {

  let currentSceneIndex = 0;

  function goToScene(nextIndex) {
    if (nextIndex === currentSceneIndex) return;
    if (nextIndex < 0 || nextIndex >= SCENES.length) return;

    const prevScene = SCENES[currentSceneIndex];
    const nextScene = SCENES[nextIndex];

    const direction = nextIndex > currentSceneIndex ? 1 : -1;

    // 1. Fade out la scène actuelle
    const prevEl = document.getElementById(prevScene.id);
    if (prevEl) {
      gsap.to(prevEl, {
        opacity: 0,
        x: -30 * direction,
        duration: 0.5,
        ease: "power2.in",
        onComplete: () => {
          prevEl.classList.remove("active");
          prevEl.style.transform = "";
        }
      });
    }

    // 2. Cache la flèche actuelle avec un fade
    gsap.to("#arrow-svg", {
      opacity: 0,
      duration: 0.4,
      onComplete: () => {
        ArrowsModule.hideArrow();
        gsap.set("#arrow-svg", { opacity: 1 });
      }
    });

    // 3. Met à jour l'autoRotation du globe et nettoie le highlighting
    GlobeModule.setAutoRotate(nextScene.autoRotate, nextScene.autoRotateSpeed);
    if (GlobeModule.clearHighlight) GlobeModule.clearHighlight();

    // 4. Tourne le globe vers la nouvelle position
    GlobeModule.rotateTo(
      nextScene.targetLat,
      nextScene.targetLon,
      nextScene.rotationDuration,
      () => {
        // Applique l'highlight du pays (si on a un countryHighlight)
        if (nextScene.countryHighlight) {
            GlobeModule.highlightCountry(nextScene.countryHighlight.url, nextScene.countryHighlight.color);
        } else if (nextScene.regionHighlight) {
            GlobeModule.highlightRegion(nextScene.regionHighlight.type, nextScene.regionHighlight.color);
        }

        // 5. Après la rotation : montre la nouvelle flèche (si applicable)
        if (nextScene.arrow) {
          const nextPanel = document.querySelector(`#${nextScene.id} .info-panel`);
          const panelSide = nextPanel && nextPanel.classList.contains("panel-left") ? "left" : "right";
          ArrowsModule.showArrow(
            nextScene.arrow,
            nextScene.targetLat,
            nextScene.targetLon,
            panelSide,
            () => {
              // Clique sur la flèche → scène suivante
              goToScene(nextIndex + 1);
            }
          );
        }
      }
    );

    // 6. Fade in la nouvelle scène (légèrement décalé)
    const nextEl = document.getElementById(nextScene.id);
    if (nextEl) {
      nextEl.style.opacity = "0";
      nextEl.style.transform = `translateX(${30 * direction}px)`;
      nextEl.classList.add("active");
      gsap.to(nextEl, {
        opacity: 1,
        x: 0,
        duration: 0.6,
        delay: 0.35,
        ease: "power2.out"
      });

      // Anime les items de la liste avec un stagger
      const listItems = nextEl.querySelectorAll(".list-item");
      if (listItems.length > 0) {
        gsap.from(listItems, {
          opacity: 0,
          x: -15,
          duration: 0.4,
          stagger: 0.1,
          delay: 0.7,
          ease: "power2.out"
        });
      }

      // Anime les éléments du panneau un par un
      const panelChildren = nextEl.querySelectorAll(".panel-tag, .panel-title, .panel-body, .quote-block, .final-title, .final-sub, .final-divider, .final-note, .credits-note");
      if (panelChildren.length > 0) {
        gsap.from(panelChildren, {
          opacity: 0,
          y: 12,
          duration: 0.45,
          stagger: 0.12,
          delay: 0.4,
          ease: "power2.out"
        });
      }
    }

    // 7. Met à jour le compteur de navigation
    const navCounter = document.getElementById("nav-counter");
    if (navCounter) {
      navCounter.textContent = `${nextIndex + 1} / ${SCENES.length}`;
    }
    
    const prevBtn = document.getElementById("nav-prev");
    const nextBtn = document.getElementById("nav-next");
    if (prevBtn) {
      prevBtn.style.opacity = nextIndex === 0 ? "0.3" : "1";
      prevBtn.style.pointerEvents = nextIndex === 0 ? "none" : "auto";
    }
    if (nextBtn) {
      nextBtn.style.opacity = nextIndex === SCENES.length - 1 ? "0.3" : "1";
      nextBtn.style.pointerEvents = nextIndex === SCENES.length - 1 ? "none" : "auto";
    }

    // 8. Appelle le callback onEnter de la scène
    if (nextScene.onEnter) nextScene.onEnter();

    currentSceneIndex = nextIndex;
  }

  function next() { goToScene(currentSceneIndex + 1); }
  function prev() { goToScene(currentSceneIndex - 1); }
  function getCurrent() { return currentSceneIndex; }

  return { goToScene, next, prev, getCurrent };

})();
