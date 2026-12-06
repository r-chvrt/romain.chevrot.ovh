(() => {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Menu en îlot flottant : indicateur de section active + tiroir mobile
  const navLinks = Array.from(document.querySelectorAll("[data-nav]"));
  const sections = ["accueil", "expertise", "parcours", "realisations", "infra", "contact"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const currentLabel = document.getElementById("island-current");
  const toggleBtn = document.getElementById("island-toggle");
  const drawer = document.getElementById("island-drawer");

  const LABELS = {
    accueil: "Accueil",
    expertise: "Expertise",
    parcours: "Parcours",
    realisations: "Réalisations",
    infra: "Infra",
    contact: "Contact",
  };

  function setActiveSection(id) {
    for (const link of navLinks) {
      if (link.dataset.nav === id) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    if (currentLabel && LABELS[id]) currentLabel.textContent = LABELS[id];
  }

  function setDrawerOpen(open) {
    if (!drawer || !toggleBtn) return;
    drawer.hidden = !open;
    toggleBtn.setAttribute("aria-expanded", String(open));
    toggleBtn.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
  }

  if (toggleBtn && drawer) {
    toggleBtn.addEventListener("click", () => setDrawerOpen(drawer.hidden));
    drawer.addEventListener("click", (evt) => {
      if (evt.target instanceof Element && evt.target.closest("a")) setDrawerOpen(false);
    });
    document.addEventListener("keydown", (evt) => {
      if (evt.key === "Escape" && !drawer.hidden) {
        setDrawerOpen(false);
        toggleBtn.focus();
      }
    });
    document.addEventListener("click", (evt) => {
      if (!drawer.hidden && evt.target instanceof Element && !evt.target.closest(".island-wrap")) {
        setDrawerOpen(false);
      }
    });
  }

  if ("IntersectionObserver" in window && sections.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: [0.1, 0.3, 0.6] }
    );
    for (const section of sections) observer.observe(section);
  }

  // Filtres des réalisations
  const filterBtns = Array.from(document.querySelectorAll(".filter"));
  const projects = Array.from(document.querySelectorAll(".project"));
  for (const btn of filterBtns) {
    btn.addEventListener("click", () => {
      const wanted = btn.dataset.filter || "all";
      for (const b of filterBtns) {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      }
      for (const card of projects) {
        const tags = (card.dataset.tags || "").split(" ");
        card.hidden = wanted !== "all" && !tags.includes(wanted);
      }
    });
  }

  // Onglets Infra (IA / OPS)
  const tabs = Array.from(document.querySelectorAll(".tab[role='tab']"));
  const panels = {
    ia: document.getElementById("panel-ia"),
    ops: document.getElementById("panel-ops"),
  };
  let activePanel = "ia";

  function showInfraPanel(name, { focus = false } = {}) {
    if (!panels[name]) return;
    activePanel = name;
    for (const tab of tabs) {
      const selected = tab.dataset.panel === name;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focus) tab.focus();
    }
    for (const [key, panel] of Object.entries(panels)) {
      if (panel) panel.hidden = key !== name;
    }
  }

  for (const tab of tabs) {
    tab.addEventListener("click", () => showInfraPanel(tab.dataset.panel));
    tab.addEventListener("keydown", (evt) => {
      if (evt.key === "Home") {
        evt.preventDefault();
        showInfraPanel("ia", { focus: true });
      } else if (evt.key === "End") {
        evt.preventDefault();
        showInfraPanel("ops", { focus: true });
      } else if (evt.key === "ArrowLeft" || evt.key === "ArrowRight") {
        evt.preventDefault();
        showInfraPanel(activePanel === "ia" ? "ops" : "ia", { focus: true });
      }
    });
  }

  for (const btn of document.querySelectorAll("[data-goto]")) {
    btn.addEventListener("click", () => showInfraPanel(btn.dataset.goto, { focus: true }));
  }

  // Compatibilité avec les anciennes ancres #ops / #global / #ia
  function syncFromHash() {
    const hash = window.location.hash.toLowerCase();
    if (hash === "#ops" || hash === "#global") {
      showInfraPanel("ops");
      document.getElementById("infra")?.scrollIntoView();
    } else if (hash === "#ia") {
      showInfraPanel("ia");
      document.getElementById("infra")?.scrollIntoView();
    }
  }

  syncFromHash();
  window.addEventListener("hashchange", syncFromHash);
})();
