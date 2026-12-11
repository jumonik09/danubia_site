const menu = document.querySelector(".menu");
const nav = document.querySelector("nav");
if (menu && nav) {
  menu.addEventListener("click", () => {
    const open = menu.getAttribute("aria-expanded") !== "true";
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
    nav.classList.toggle("open", open);
  });
  nav.querySelectorAll("a").forEach((link) =>
    link.addEventListener("click", () => {
      setTimeout(() => {
        nav.classList.remove("open");
        menu.setAttribute("aria-expanded", "false");
        menu.setAttribute("aria-label", "Abrir menu");
      }, 0);
    })
  );

  // Fecha o menu ao sair da navegação ou voltar ao layout de computador.
  function closeMenu() {
    nav.classList.remove("open");
    menu.setAttribute("aria-expanded", "false");
    menu.setAttribute("aria-label", "Abrir menu");
  }
  menu.setAttribute("aria-controls", "main-navigation");
  nav.id = "main-navigation";
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      closeMenu();
      menu.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!nav.contains(event.target) && !menu.contains(event.target)) closeMenu();
  });
  window.matchMedia("(min-width: 1101px)").addEventListener("change", closeMenu);
}

const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
document.querySelectorAll("video").forEach((video) => {
  let visible = false;
  let manualPause = false;
  let suspended = false;
  const sound = video.parentElement.querySelector(".hero-sound");
  const syncSound = () => { sound.hidden = !video.muted; };
  video.addEventListener("volumechange", syncSound);
  sound.addEventListener("click", () => {
    video.muted = false;
    if (!video.volume) video.volume = 1;
    video.play().catch(() => { video.muted = true; });
    video.focus({ preventScroll: true });
  });
  const startVideo = async () => {
    try {
      await video.play();
    } catch (error) {
      if (error.name !== "NotAllowedError" || suspended || manualPause || video.muted) return;
      video.muted = true;
      syncSound();
      video.play().catch(() => { /* O botão permite iniciar com som. */ });
    }
  };
  video.playbackRate = Number(video.dataset.playbackRate || 1);
  video.addEventListener("pause", () => {
    if (!suspended && visible && !document.hidden) manualPause = true;
  });
  video.addEventListener("play", () => { manualPause = false; });
  const update = () => {
    suspended = !visible || document.hidden;
    if (suspended) {
      video.pause();
    } else if (!manualPause && !preference.matches && !navigator.connection?.saveData) {
      startVideo();
    }
  };
  document.addEventListener("visibilitychange", update);
  preference.addEventListener("change", () => {
    if (preference.matches) video.pause();
    else update();
  });
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(video);
  }
});

// Entrada suave, uma única vez, sem esconder conteúdo caso a animação não rode.
(() => {
  const motionPreference = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );
  if (
    motionPreference.matches ||
    !("IntersectionObserver" in window) ||
    !Element.prototype.animate
  )
    return;

  const activeAnimations = new Set();
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        if (motionPreference.matches) return;
        const animation = entry.target.animate(
          [
            { opacity: 0, transform: "translateY(12px)" },
            { opacity: 1, transform: "translateY(0)" }
          ],
          { duration: 600, easing: "cubic-bezier(.2,.65,.3,1)" }
        );
        activeAnimations.add(animation);
        animation.finished.then(
          () => activeAnimations.delete(animation),
          () => activeAnimations.delete(animation)
        );
      });
    },
    { threshold: 0.08 }
  );

  document
    .querySelectorAll(
      ".hero-copy, .hero-media, .about-photo, .about-copy, .services-heading, .service-row, .invite > h2, .booking-button"
    )
    .forEach((element) => observer.observe(element));

  motionPreference.addEventListener("change", (event) => {
    if (!event.matches) return;
    observer.disconnect();
    activeAnimations.forEach((animation) => animation.cancel());
    activeAnimations.clear();
  });
})();

// Galeria com passagem automática, controles e pausa.
(() => {
  function initPhotos() {
    document.querySelectorAll(".photo-carousel").forEach((carousel) => {
      const track = carousel.querySelector(".photo-track");
      const slides = carousel.querySelectorAll(".photo-slide");
      const pause = carousel.querySelector(".photo-pause");
      const previous = carousel.querySelector(".photo-prev");
      const next = carousel.querySelector(".photo-next");
      const count = carousel.querySelector(".photo-count");
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
      let page = 0;
      let paused = false;
      let timer;
      let visible = !("IntersectionObserver" in window);
      if (!track || !pause || !previous || !next || !count || slides.length === 0) return;
      const readPhotosPerPage = () =>
        Number(getComputedStyle(carousel).getPropertyValue("--photos-per-page")) || 1;
      let perPage = readPhotosPerPage();
      const pageCount = () => Math.ceil(slides.length / perPage);
      const firstPhotoIndex = () =>
        Math.min(page * perPage, Math.max(0, slides.length - perPage));
      const render = (animate = true) => {
        const firstIndex = firstPhotoIndex();
        const first = firstIndex + 1;
        const last = Math.min(first + perPage - 1, slides.length);
        track.scrollTo({
          left: firstIndex * track.clientWidth / perPage,
          behavior: !animate || reduced.matches ? "instant" : "smooth"
        });
        count.textContent =
          `${first === last ? first : `${first}–${last}`} / ${slides.length}`;
      };
      const move = (direction) => {
        page = (page + direction + pageCount()) % pageCount();
        render();
      };
      const stop = () => {
        clearInterval(timer);
        timer = undefined;
      };
      const start = () => {
        stop();
        if (visible && !paused && !document.hidden && pageCount() > 1)
          timer = setInterval(() => move(1), 3000);
      };
      const label = () => {
        pause.textContent = paused ? "Reproduzir" : "Pausar";
        count.setAttribute("aria-live", paused ? "polite" : "off");
        pause.setAttribute(
          "aria-label",
          paused ? "Iniciar passagem automática" : "Pausar passagem automática"
        );
      };
      previous.addEventListener("click", () => {
        move(-1);
        start();
      });
      next.addEventListener("click", () => {
        move(1);
        start();
      });
      pause.addEventListener("click", () => {
        paused = !paused;
        label();
        start();
      });
      if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          start();
        });
        observer.observe(track);
      }
      document.addEventListener("visibilitychange", start);
      window.addEventListener("resize", () => {
        const updatedPerPage = readPhotosPerPage();
        if (updatedPerPage !== perPage) {
          page = Math.floor(firstPhotoIndex() / updatedPerPage);
          perPage = updatedPerPage;
        }
        render(false);
      });
      reduced.addEventListener("change", () => render(false));
      render(false);
      label();
      start();
    });
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", initPhotos, { once: true });
  else initPhotos();
})();

// Submenu: hover e teclado no desktop; lista sempre aberta no mobile.
(() => {
  function initSubmenus() {
    const mobile = window.matchMedia("(max-width: 1100px)");
    document.querySelectorAll(".nav-disclosure").forEach((details) => {
      if (details.dataset.submenuReady) return;
      details.dataset.submenuReady = "true";
      const summary = details.querySelector("summary");
      const close = () => { details.open = mobile.matches; };
      close();
      mobile.addEventListener("change", close);
      details.addEventListener("pointerenter", (event) => {
        if (!mobile.matches && event.pointerType !== "touch") details.open = true;
      });
      details.addEventListener("pointerleave", () => {
        if (!mobile.matches && !details.contains(document.activeElement)) close();
      });
      details.addEventListener("focusin", () => { details.open = true; });
      details.addEventListener("focusout", (event) => {
        if (!details.contains(event.relatedTarget)) close();
      });
      summary.addEventListener("click", (event) => {
        // O texto navega; a seta mantém as opções abertas.
        if (event.target.closest("a[href]")) return;
        event.preventDefault();
        details.open = true;
      });
      details.addEventListener("toggle", () => {
        if (mobile.matches && !details.open) details.open = true;
      });
      details.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !mobile.matches) {
          event.stopPropagation();
          summary.focus();
          details.open = false;
        }
      });
      details.addEventListener("click", (event) => {
        if (event.target.closest("a")) setTimeout(close, 0);
      });
      document.addEventListener("click", (event) => {
        if (!details.contains(event.target)) close();
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initSubmenus);
  else initSubmenus();
})();

// Abre a lista de Serviços sem acrescentar uma âncora ao endereço.
(() => {
  function initServicesScroll() {
    const section = document.querySelector('main section.catalog#servicos');
    if (!section || window.location.hash) return;
    const showServices = () => {
      // As fontes podem alterar a altura da abertura em telas estreitas.
      const fontsReady = document.fonts?.ready || Promise.resolve();
      fontsReady.then(() => requestAnimationFrame(() => {
        // Preserve uma âncora escolhida enquanto a página carregava.
        if (!window.location.hash) {
          const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
          const scroller = document.scrollingElement || document.documentElement;
          const padding = parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0;
          // Alinha a janela sem acumular espaçamentos dos contêineres WordPress.
          const top = window.scrollY + section.getBoundingClientRect().top - margin - padding;
          window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
        }
      }));
    };
    if (document.readyState === "complete") showServices();
    else window.addEventListener("load", showServices, { once: true });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initServicesScroll, { once: true });
  } else initServicesScroll();
})();
