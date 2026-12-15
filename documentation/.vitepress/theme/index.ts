import DefaultTheme from 'vitepress/theme';
import { useRoute, useRouter } from 'vitepress';
import { defineComponent, h, onBeforeUnmount, onMounted, onUnmounted, ref, watch } from 'vue';
import { mountSiteNavbar } from '../../../src/demo/components/site-navbar.js';
import { mountDemoFooter, syncDemoFooter } from '../../../src/demo/demo-footer.js';
import { readDemoLanguage, writeDemoLanguage } from '../../../src/demo/demo-language-switch.js';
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
    const languageForPath = (path: string) => path.startsWith('/docs-preview/en/') ? 'en' : 'it';
    const syncRoute = () => {
      const language = languageForPath(route.path);
      writeDemoLanguage(language);
      document.documentElement.lang = language;
      nav?.sync(language);
      if (footer.value) syncDemoFooter(footer.value, language);
      navbar.value?.querySelector('[data-navbar-label="documentation"]')?.closest('a')?.setAttribute('href', `/docs-preview/${language}/`);
    };
    onMounted(() => {
      // Move the existing VitePress component, retaining its state and hotkeys.
      const search = document.querySelector<HTMLElement>('.VPNavBarSearch');
      if (search?.parentNode) {
        const placeholder = document.createComment('VitePress search');
        search.before(placeholder);
        const desktop = window.matchMedia('(min-width: 960px)');
        const placeSearch = () => {
          if (desktop.matches && sidebarSearch.value) sidebarSearch.value.appendChild(search);
          else placeholder.before(search);
        };
        const stopWatching = watch(sidebarSearch, placeSearch, { flush: 'sync' });
        desktop.addEventListener('change', placeSearch);
        placeSearch();
        cleanupSearch = () => {
          stopWatching();
          desktop.removeEventListener('change', placeSearch);
          placeholder.before(search);
          placeholder.remove();
        };
      }
      const neutral = route.path === '/docs-preview/' || route.path === '/docs-preview/index.html';
      const initial = neutral ? readDemoLanguage() : languageForPath(route.path);
      writeDemoLanguage(initial);
      nav = mountSiteNavbar(navbar.value, {
        documentationHref: `/docs-preview/${initial}/`,
        onLanguageChange: (language: string) => {
          const suffix = route.path.replace(/^\/docs-preview\/(?:it|en)\//, '');
          void router.go(`/docs-preview/${language}/${suffix}${window.location.hash}`);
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
      if (neutral) void router.go(`/docs-preview/${initial}/`);
      else syncRoute();
    });
    watch(() => route.path, () => { if (typeof document !== 'undefined') syncRoute(); });
    onBeforeUnmount(() => cleanupSearch());
    onUnmounted(() => { nav?.destroy(); cleanupFooter(); });
    return () => h(DefaultTheme.Layout, null, {
      'layout-top': () => h('div', { ref: navbar, class: 'amb-docs-navbar' }),
      'sidebar-nav-before': () => h('div', { ref: sidebarSearch, class: 'amb-docs-sidebar-search' }),
      'layout-bottom': () => h('div', { ref: footer, class: 'amb-docs-footer' })
    });
  }
});
export default { extends: DefaultTheme, Layout };
