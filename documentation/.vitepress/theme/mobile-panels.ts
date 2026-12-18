// Coordinate only interactions that the independent native controls cannot see.
export function coordinateMobilePanels(layout: Element): () => void {
  const sidebarDesktop = window.matchMedia('(min-width: 960px)');
  const siteMobile = window.matchMedia('(max-width: 1080px)');
  const outlineDesktop = window.matchMedia('(min-width: 1280px)');
  let closing = false;

  const closeSiteMenu = () => {
    const toggle = layout.querySelector<HTMLButtonElement>('.site-navbar__menu-toggle[aria-expanded="true"]');
    if (toggle) toggle.click();
  };
  const closeSidebar = () => {
    if (layout.querySelector('.VPSidebar.open')) {
      layout.querySelector<HTMLElement>(':scope > .VPBackdrop')?.click();
    }
  };
  const closeOutline = () => {
    layout.querySelector<HTMLButtonElement>('.VPLocalNavOutlineDropdown > button.open')?.click();
  };
  const run = (action: () => void) => {
    if (closing) return;
    closing = true;
    try { action(); } finally { closing = false; }
  };
  const onPointerDown = (event: PointerEvent) => {
    if (!siteMobile.matches || !(event.target instanceof Node)) return;
    const menu = layout.querySelector('.site-navbar__menu');
    const toggle = layout.querySelector('.site-navbar__menu-toggle');
    if (!menu?.contains(event.target) && !toggle?.contains(event.target)) run(closeSiteMenu);
  };
  const onFocusIn = (event: FocusEvent) => {
    if (!siteMobile.matches || !(event.target instanceof Node)) return;
    const menu = layout.querySelector('.site-navbar__menu');
    const toggle = layout.querySelector('.site-navbar__menu-toggle');
    if (!menu?.contains(event.target) && !toggle?.contains(event.target)) run(closeSiteMenu);
  };
  const onClick = (event: MouseEvent) => {
    if (closing || !(event.target instanceof Element)) return;
    const target = event.target;
    if (target.closest('.site-navbar__menu-toggle') && siteMobile.matches) {
      run(() => { closeSidebar(); closeOutline(); });
    } else if (!sidebarDesktop.matches && target.closest('.VPLocalNavOutlineDropdown > button, .VPNavBarSearch button')) {
      run(closeSidebar);
    } else if (target.matches('.VPBackdrop') && layout.querySelector('.VPSidebar.open')?.contains(document.activeElement)) {
      layout.querySelector<HTMLButtonElement>('.VPLocalNav .menu')?.focus();
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (outlineDesktop.matches || document.querySelector('.VPLocalSearchBox')) return;
    const target = event.target;
    const editing = target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName));
    if (((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') || (event.key === '/' && !editing)) {
      run(() => { if (siteMobile.matches) closeSiteMenu(); if (!sidebarDesktop.matches) closeSidebar(); closeOutline(); });
    }
  };
  const onBreakpoint = () => run(() => {
    if (sidebarDesktop.matches) closeSidebar();
    if (!siteMobile.matches) closeSiteMenu();
    if (outlineDesktop.matches) closeOutline();
  });
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('focusin', onFocusIn, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKeyDown, true);
  sidebarDesktop.addEventListener('change', onBreakpoint);
  siteMobile.addEventListener('change', onBreakpoint);
  outlineDesktop.addEventListener('change', onBreakpoint);
  return () => {
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('focusin', onFocusIn, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKeyDown, true);
    sidebarDesktop.removeEventListener('change', onBreakpoint);
    siteMobile.removeEventListener('change', onBreakpoint);
    outlineDesktop.removeEventListener('change', onBreakpoint);
  };
}
