// VitePress owns the outline, its links and its open/close state. Enhance only
// the mobile control, which does not expose that state or track active links.
export function enhanceMobileOutline(layout: Element): () => void {
  const mobile = window.matchMedia('(max-width: 1279px)');
  let dropdown: HTMLElement | null = null;
  let button: HTMLButtonElement | null = null;
  let frame = 0;

  const updateActive = () => {
    frame = 0;
    if (!mobile.matches || !button?.classList.contains('open') || !dropdown) return;
    const panel = dropdown.querySelector<HTMLElement>('.items');
    const bar = dropdown.closest<HTMLElement>('.VPLocalNav');
    if (!panel || !bar) return;
    const links = [...panel.querySelectorAll<HTMLAnchorElement>('a.outline-link')];
    const boundary = bar.getBoundingClientRect().bottom + 24;
    let active: HTMLAnchorElement | undefined;
    for (const link of links) {
      try {
        const id = decodeURIComponent(new URL(link.href).hash.slice(1));
        const heading = document.getElementById(id);
        if (heading && heading.getBoundingClientRect().top <= boundary) active = link;
      } catch {
        // Ignore an invalid anchor without interfering with native navigation.
      }
    }
    if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1) {
      active = links.at(-1);
    }
    links.forEach(link => {
      const current = link === active;
      link.classList.toggle('is-current', current);
      if (current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };
  const scheduleUpdate = () => {
    if (mobile.matches && button?.classList.contains('open') && !frame) {
      frame = requestAnimationFrame(updateActive);
    }
  };
  const sync = () => {
    if (!dropdown) return;
    const currentButton = dropdown.querySelector<HTMLButtonElement>(':scope > button');
    if (button !== currentButton) {
      button = currentButton;
      if (button) changes.observe(button, { attributes: true, attributeFilter: ['class'] });
    }
    if (!button) return;
    const hasOutline = !!button.querySelector('.menu-text');
    const open = hasOutline && button.classList.contains('open');
    if (hasOutline) button.setAttribute('aria-expanded', String(open));
    else button.removeAttribute('aria-expanded');
    const panel = dropdown.querySelector<HTMLElement>('.items');
    if (open && panel) {
      panel.id = 'amb-mobile-outline';
      button.setAttribute('aria-controls', panel.id);
      scheduleUpdate();
    } else button.removeAttribute('aria-controls');
  };
  const changes = new MutationObserver(sync);
  const connect = () => {
    const next = layout.querySelector<HTMLElement>('.VPLocalNavOutlineDropdown');
    if (next === dropdown) return;
    changes.disconnect();
    dropdown = next;
    button = null;
    if (dropdown) changes.observe(dropdown, { childList: true });
    sync();
  };
  const layoutChanges = new MutationObserver(connect);
  layoutChanges.observe(layout, { childList: true });
  const onEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && mobile.matches && button?.classList.contains('open') &&
        dropdown?.querySelector('.items')?.contains(document.activeElement)) button.focus();
  };
  document.addEventListener('keydown', onEscape, true);
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate, { passive: true });
  connect();
  return () => {
    layoutChanges.disconnect();
    changes.disconnect();
    document.removeEventListener('keydown', onEscape, true);
    window.removeEventListener('scroll', scheduleUpdate);
    window.removeEventListener('resize', scheduleUpdate);
    if (frame) cancelAnimationFrame(frame);
  };
}
