import DefaultTheme from 'vitepress/theme';
import { useRoute, useRouter } from 'vitepress';
import { defineComponent, h, onBeforeUnmount, onMounted, onUnmounted, ref, watch } from 'vue';
import { mountSiteNavbar } from '../../../src/demo/components/site-navbar.js';
import { mountDemoFooter, syncDemoFooter } from '../../../src/demo/demo-footer.js';
import { readDemoLanguage, writeDemoLanguage } from '../../../src/demo/demo-language-switch.js';
import { data as pages } from './pages.data';
import { languageDestination } from './language-navigation.mjs';
import { enhanceMobileOutline } from './mobile-outline';
import { coordinateMobilePanels } from './mobile-panels';
import InteractiveExample from './InteractiveExample.vue';
import './style.css';

const Layout = defineComponent({
  setup() {
    const navbar = ref<HTMLElement | null>(null);
    const footer = ref<HTMLElement | null>(null);
    const sidebarSearch = ref<HTMLElement | null>(null);
    const route = useRoute();
    const router = useRouter();
    let nav: ReturnType<typeof mountSiteNavbar> = null;
    let cleanupFooter = () => {};
    let cleanupSearch = () => {};
    let cleanupSidebar = () => {};
    let cleanupOutline = () => {};
    let cleanupPanels = () => {};
    const languageForPath = (path: string) => path.startsWith('/docs/en/') ? 'en' : 'it';
    const syncRoute = () => {
      const language = languageForPath(route.path);
      writeDemoLanguage(language);
      document.documentElement.lang = language;
      nav?.sync(language);
      if (footer.value) syncDemoFooter(footer.value, language);
      navbar.value?.querySelector('[data-navbar-label="documentation"]')?.closest('a')?.setAttribute('href', `/docs/${language}/`);
    };
    onMounted(() => {
      const layout = navbar.value?.closest('.Layout');
      if (layout) {
        cleanupOutline = enhanceMobileOutline(layout);
        cleanupPanels = coordinateMobilePanels(layout);
      }
      const sidebar = document.querySelector<HTMLElement>('.VPSidebar');
      if (sidebar) {
        // VitePress owns expansion state; expose that state to assistive technology.
        const syncControls = () => {
          sidebar.querySelectorAll<HTMLElement>('.VPSidebarItem').forEach(section => {
            const control = section.querySelector<HTMLElement>(':scope > .item');
            if (!control) return;
            if (section.classList.contains('collapsible')) {
              control.setAttribute('aria-expanded', String(!section.classList.contains('collapsed')));
              const caret = control.querySelector<HTMLElement>(':scope > .caret');
              if (!section.classList.contains('is-link') && caret) {
                caret.removeAttribute('role');
                caret.removeAttribute('tabindex');
                caret.setAttribute('aria-hidden', 'true');
              }
            } else if (!section.classList.contains('is-link')) {
              control.removeAttribute('role');
              control.removeAttribute('tabindex');
            }
          });
        };
        const onSpace = (event: KeyboardEvent) => {
          if (event.key !== ' ' || !(event.target instanceof HTMLElement)) return;
          const control = event.target;
          if (!control.matches('.VPSidebarItem.collapsible:not(.is-link) > .item')) return;
          event.preventDefault();
          control.click();
        };
        const observer = new MutationObserver(syncControls);
        observer.observe(sidebar, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
        sidebar.addEventListener('keydown', onSpace);
        syncControls();
        cleanupSidebar = () => { observer.disconnect(); sidebar.removeEventListener('keydown', onSpace); };
      }
      // Move the existing VitePress component, retaining its state and hotkeys.
      const search = document.querySelector<HTMLElement>('.VPNavBarSearch');
      if (search?.parentNode) {
        const placeholder = document.createComment('VitePress search');
        search.before(placeholder);
        const desktop = window.matchMedia('(min-width: 960px)');
        const placeSearch = () => {
          if (desktop.matches && sidebarSearch.value) {
            sidebarSearch.value.appendChild(search);
          } else if (!desktop.matches) {
            const container = document.querySelector<HTMLElement>('.VPLocalNav > .container');
            const outline = container?.querySelector<HTMLElement>('.VPLocalNavOutlineDropdown');
            if (container && outline) container.insertBefore(search, outline);
            else placeholder.before(search);
          } else {
            placeholder.before(search);
          }
        };
        const stopWatching = watch(sidebarSearch, placeSearch, { flush: 'sync' });
        // VitePress may replace the local navigation when the route changes.
        const layout = navbar.value?.closest('.Layout');
        const observer = new MutationObserver(placeSearch);
        if (layout) observer.observe(layout, { childList: true });
        desktop.addEventListener('change', placeSearch);
        placeSearch();
        cleanupSearch = () => {
          stopWatching();
          observer.disconnect();
          desktop.removeEventListener('change', placeSearch);
          placeholder.before(search);
          placeholder.remove();
        };
      }
      const neutral = route.path === '/docs/' || route.path === '/docs/index.html';
      const initial = neutral ? readDemoLanguage() : languageForPath(route.path);
      writeDemoLanguage(initial);
      nav = mountSiteNavbar(navbar.value, {
        documentationHref: `/docs/${initial}/`,
        onLanguageChange: (language: string) => {
          void router.go(languageDestination(pages, route.path, language, window.location.hash));
        }
      });
      cleanupFooter = mountDemoFooter(footer.value);
      // VitePress leaves links with an explicit target to the browser.
      for (const host of [navbar.value, footer.value]) {
        host?.querySelectorAll<HTMLAnchorElement>('a[href]').forEach(link => {
          const destination = new URL(link.href, window.location.href);
          if (destination.origin === window.location.origin &&
              ['/', '/vue/', '/angular/', '/install/'].includes(destination.pathname)) {
            link.target = '_self';
          }
        });
      }
      if (neutral) void router.go(`/docs/${initial}/`);
      else syncRoute();
    });
    watch(() => route.path, () => { if (typeof document !== 'undefined') syncRoute(); });
    onBeforeUnmount(() => { cleanupSearch(); cleanupSidebar(); cleanupOutline(); cleanupPanels(); });
    onUnmounted(() => { nav?.destroy(); cleanupFooter(); });
    return () => h(DefaultTheme.Layout, null, {
      'layout-top': () => h('div', { ref: navbar, class: 'amb-docs-navbar' }),
      'sidebar-nav-before': () => h('div', { ref: sidebarSearch, class: 'amb-docs-sidebar-search' }),
      'layout-bottom': () => h('div', { ref: footer, class: 'amb-docs-footer' })
    });
  }
});
export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) { app.component('InteractiveExample', InteractiveExample); }
};
