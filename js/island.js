// Îlot de navigation : pastille glissante, section active en bleu, état « décollé » au défilement.
// Une seule source de vérité : la pastille va sur le lien survolé, sinon sur le lien
// focalisé au clavier, sinon sur la section active. Après un clic, la section visée devient
// active tout de suite et le suivi du défilement est suspendu jusqu'à l'arrivée.
(() => {
  const island = document.querySelector('.island');
  const pill = island && island.querySelector('.island-pill');
  if (!pill) return;

  const dropdown = island.querySelector('.island-dropdown');
  const summary = dropdown.querySelector('summary');
  const links = [...island.querySelectorAll('a[href^="#"]')];
  const items = [...island.querySelectorAll(':scope > .island-link, :scope > .island-dropdown')];
  const itemOf = link => dropdown.contains(link) ? dropdown : link;
  const sectionOf = new Map(links.map((link) => [link, document.getElementById(link.hash.slice(1))]));
  let current = island.querySelector('a[aria-current]') || links[0];
  let hovered = null;
  let openedOnHover = false;
  let lockedUntilScrollEnds = false;
  let scrollEndTimer = 0;
  const hasScrollEnd = 'onscrollend' in window;

  const pillTarget = () => {
    if (hovered) return hovered;
    const focus = document.activeElement;
    const focused = focus?.matches(':focus-visible') && items.find(item => item.contains(focus));
    return focused || itemOf(current);
  };

  const render = (instant = false) => {
    const item = pillTarget();
    if (instant) pill.setAttribute('data-instant', '');
    pill.style.setProperty('--pill-x', item.offsetLeft + 'px');
    pill.style.setProperty('--pill-w', item.offsetWidth + 'px');
    pill.toggleAttribute('data-current', item === itemOf(current));
    dropdown.toggleAttribute('data-current', itemOf(current) === dropdown);
    pill.setAttribute('data-shown', '');
    if (instant) requestAnimationFrame(() => requestAnimationFrame(() => pill.removeAttribute('data-instant')));
  };

  const setCurrent = (link) => {
    if (!link || link === current) return;
    current.removeAttribute('aria-current');
    current = link;
    current.setAttribute('aria-current', 'true');
    render();
  };

  // Section active : la dernière dont le haut a passé le tiers de l'écran (la dernière en bas de page)
  const activeFromScroll = () => {
    const line = innerHeight / 3;
    const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    let active = links[0];
    for (const link of links) {
      const section = sectionOf.get(link);
      if (section && (section.getBoundingClientRect().top <= line || atBottom)) active = link;
    }
    return active;
  };

  const unlock = () => {
    lockedUntilScrollEnds = false;
    setCurrent(activeFromScroll());
  };

  function closeDropdown() {
    dropdown.open = false;
    openedOnHover = false;
  }

  dropdown.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && !dropdown.open) {
      openedOnHover = true;
      dropdown.open = true;
    }
  });
  dropdown.addEventListener('pointerleave', () => {
    if (openedOnHover && !dropdown.matches(':focus-within')) closeDropdown();
  });
  summary.addEventListener('click', event => {
    if (openedOnHover && event.detail > 0) event.preventDefault();
    openedOnHover = false;
  });
  dropdown.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !dropdown.open) return;
    event.preventDefault();
    closeDropdown();
    summary.focus();
  });
  dropdown.addEventListener('focusout', event => {
    if (event.relatedTarget && !dropdown.contains(event.relatedTarget)) closeDropdown();
  });
  document.addEventListener('click', event => {
    if (!dropdown.contains(event.target)) closeDropdown();
  });

  items.forEach(item => {
    item.addEventListener('pointerenter', () => { hovered = item; render(); });
  });
  island.addEventListener('pointerleave', () => { hovered = null; render(); });
  island.addEventListener('focusin', () => render());
  island.addEventListener('focusout', () => requestAnimationFrame(() => render()));

  links.forEach(link => {
    link.addEventListener('click', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (dropdown.contains(link)) {
        closeDropdown();
        sectionOf.get(link).focus({ preventScroll: true });
      }
      setCurrent(link);
      lockedUntilScrollEnds = true;
      clearTimeout(scrollEndTimer);
      scrollEndTimer = setTimeout(unlock, 2500); // filet si aucun défilement n'a lieu
    });
  });

  addEventListener('scroll', () => {
    island.toggleAttribute('data-stuck', scrollY > 8);
    if (lockedUntilScrollEnds) {
      // Sans « scrollend » natif : fin du défilement = 150 ms sans événement
      if (!hasScrollEnd) {
        clearTimeout(scrollEndTimer);
        scrollEndTimer = setTimeout(unlock, 150);
      }
      return;
    }
    setCurrent(activeFromScroll());
  }, { passive: true });

  if (hasScrollEnd) {
    addEventListener('scrollend', () => {
      if (!lockedUntilScrollEnds) return;
      clearTimeout(scrollEndTimer);
      unlock();
    });
  }

  // État initial calculé avant toute animation, puis recalé quand les polices changent les largeurs
  island.toggleAttribute('data-stuck', scrollY > 8);
  setCurrent(activeFromScroll());
  render(true);
  island.setAttribute('data-ready', '');
  if (document.fonts) document.fonts.ready.then(() => render(true));
  addEventListener('resize', () => render(true));
})();
