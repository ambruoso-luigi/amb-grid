import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createDemoActionTutorial, type TutorialState } from '../../../../src/demo/components/demo-action-tutorial.js';
import '../../../../src/demo/components/demo-tutorial-effects.css';
import { publicExampleTranslations } from '../../../../src/demo/example-copy.js';
import { InventoryShell, type InventoryShellHandle } from './InventoryShell';
import { TableGuideAccordion, type TableGuideHandle } from './TableGuideAccordion';
import { createTutorialSession, type TutorialSession } from '../tutorial-session';
import { REACT_INVENTORY_TUTORIAL_ENABLED, REACT_INVENTORY_TUTORIAL_ID, reactInventoryTutorialPrefix as prefix, reactInventoryTutorialSteps } from '../react-inventory-tutorial';
import type { InventoryTutorialEvents } from '../react-inventory-tutorial';
import { createInventoryTutorialAdapter } from '../react-inventory-tutorial-adapter';
import { supplierCopy, supplierReference } from '../react-inventory-supplier-copy';

type Language = 'it' | 'en';

export function InventoryWorkspace({ language, tutorialEnabled = REACT_INVENTORY_TUTORIAL_ENABLED }: { language: Language; tutorialEnabled?: boolean }) {
  const launcher = useRef<HTMLButtonElement | null>(null);
  const host = useRef<HTMLDivElement | null>(null);
  const guide = useRef<TableGuideHandle | null>(null);
  const ordinary = useRef<InventoryShellHandle | null>(null);
  const training = useRef<InventoryShellHandle | null>(null);
  const controller = useRef<ReturnType<typeof createDemoActionTutorial> | null>(null);
  const currentSession = useRef<TutorialSession | null>(null);
  const loaded = useRef<{ id: string; resolve: (success: boolean) => void } | null>(null);
  const adapter = useRef<ReturnType<typeof createInventoryTutorialAdapter> | null>(null);
  const recoveryElement = useRef<HTMLParagraphElement | null>(null);
  const tutorialEvents = useMemo<InventoryTutorialEvents>(() => ({
    capture: () => adapter.current?.events.capture() ?? null,
    editing: event => adapter.current?.events.editing(event),
    committed: event => adapter.current?.events.committed(event),
    lookup: event => adapter.current?.events.lookup(event),
    payload: event => adapter.current?.events.payload(event),
    payloadClosed: event => adapter.current?.events.payloadClosed(event),
    partial: event => adapter.current?.events.partial(event),
    savingStarted: ticket => adapter.current?.events.savingStarted(ticket),
    savingFailed: () => adapter.current?.events.savingFailed(),
    saved: event => adapter.current?.events.saved(event),
    sync: (...args) => adapter.current?.events.sync(...args),
  }), []);
  const restored = useRef<((success: boolean) => void) | null>(null);
  const [session, setSession] = useState<TutorialSession | null>(null);
  const [transitioning, setTransitioning] = useState(false);
  const [visible, setVisible] = useState(false);
  const [finished, setFinished] = useState(false);
  const [restoreVersion, setRestoreVersion] = useState(0);
  const focusLauncher = useRef(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const orderedRows = useRef(true);
  const standardStatus = useRef(true);
  const locale = useRef(language);
  locale.current = language;
  const enabled = useRef(tutorialEnabled);
  enabled.current = tutorialEnabled;

  useLayoutEffect(() => {
    if (!session && !transitioning && restored.current) {
      try {
        ordinary.current?.resume();
        restored.current(true);
      } catch {
        restored.current(false);
      }
      restored.current = null;
    }
  }, [session, transitioning, restoreVersion]);

  useLayoutEffect(() => {
    if (!visible && focusLauncher.current) {
      focusLauncher.current = false;
      launcher.current?.focus({ preventScroll: true });
    }
  }, [visible]);

  useLayoutEffect(() => {
    const element = host.current;
    if (!visible || !element) return;
    const navbar = document.querySelector<HTMLElement>('#site-navbar');
    if (!navbar) return;
    const update = () => element.style.setProperty('--react-tutorial-navbar-height', `${navbar.getBoundingClientRect().height}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(navbar);
    return () => { observer.disconnect(); element.style.removeProperty('--react-tutorial-navbar-height'); };
  }, [visible]);

  useEffect(() => {
    if (!host.current || !launcher.current) return;
    let active = true;
    const note = document.createElement('p');
    note.className = 'demo-main-tutorial-note';
    const recoveryMessage = document.createElement('p');
    recoveryMessage.className = 'react-tutorial-recovery';
    recoveryMessage.setAttribute('role', 'status');
    recoveryMessage.hidden = true;
    recoveryElement.current = recoveryMessage;
    const clearHighlights = () => {
      adapter.current?.reset();
      host.current?.closest('.react-demo-panel')?.querySelectorAll('.demo-crud-tutorial-target').forEach(target => {
        target.classList.remove('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse', 'demo-crud-tutorial-target--rays');
      });
    };
    const reset = async () => {
      const starting = currentSession.current === null;
      setTransitioning(true);
      setErrorKey(null);
      clearHighlights();
      try {
        if (currentSession.current) await currentSession.current.release();
        if (!active) return false;
        const next = await createTutorialSession();
        if (!active) { await next.release(); return false; }
        currentSession.current = next;
        const ready = new Promise<boolean>(resolve => { loaded.current = { id: next.id, resolve }; });
        setSession(next);
        const success = await ready;
        if (active && success) setFinished(false);
        if (active && !success) {
          if (starting) await restore();
          if (active) setErrorKey(`${prefix}.tutorialInitFailed`);
        }
        return success;
      } catch (error) {
        console.error('[React tutorial] Initialization failed', error);
        if (active) {
          if (starting) await restore();
          if (active) setErrorKey(`${prefix}.tutorialInitFailed`);
        }
        return false;
      } finally {
        if (active) setTransitioning(false);
      }
    };
    const restore = async () => {
      setTransitioning(true);
      setErrorKey(null);
      clearHighlights();
      try {
        if (currentSession.current) await currentSession.current.release();
        if (!active) return false;
        currentSession.current = null;
        const ready = new Promise<boolean>(resolve => { restored.current = resolve; });
        setSession(null);
        setTransitioning(false);
        setRestoreVersion(version => version + 1);
        return await ready;
      } catch (error) {
        console.error('[React tutorial] Restoration failed', error);
        if (active) setErrorKey(`${prefix}.tutorialRestoreFailed`);
        return false;
      } finally {
        if (active) setTransitioning(false);
      }
    };
    const translations: Record<Language, Record<string, string>> = { it: {}, en: {} };
    for (const language of ['it', 'en'] as const) {
      for (const key of [`${prefix}.supplierSearch`, `${prefix}.supplierApply`]) {
        Object.defineProperty(translations[language], key, { enumerable: true, get: () => supplierCopy(publicExampleTranslations[language][key], supplierReference(training.current?.getGrid() ?? null)) });
      }
    }
    const instance = createDemoActionTutorial({
      host: host.current, variant: 'crud', initiallyHidden: true, externalOpenButton: launcher.current,
      panelId: REACT_INVENTORY_TUTORIAL_ID, locale: locale.current, tutorialCopyPrefix: prefix, translations,
      instructionKeyFor: (step, action) => {
        if (orderedRows.current && !(step.id === 'product-status' && !standardStatus.current)) return action.instructionKey;
        if (step.id === 'product-status') return `${prefix}.productStatusByCode`;
        return ['stock-quantity', 'unit-price', 'validation-error'].includes(step.id)
          || (step.id === 'supplier-lookup' && action.actionId === 'lookup-open')
          ? `${action.instructionKey}ByCode` : action.instructionKey;
      },
      titleKey: `${prefix}.tutorialTitle`, completedKey: `${prefix}.tutorialCompleted`, steps: reactInventoryTutorialSteps,
      onBeforeRestart: () => {
        const available = enabled.current && (currentSession.current ? training.current : ordinary.current)?.canSuspend();
        if (!available) setErrorKey(`${prefix}.tutorialBusy`);
        return Boolean(available);
      },
      onRestart: reset, onBeforeSkip: restore,
      onSkipSuccess: () => { focusLauncher.current = true; },
      onCompleteAction: restore,
      onCompleteSuccess: ({ openGuide }: { openGuide: boolean }) => {
        if (openGuide) guide.current?.open();
        else { setFinished(true); focusLauncher.current = true; }
      },
      onStateChange: (state: TutorialState) => {
        if (!active) return;
        setVisible(!state.hidden && !state.destroyed);
        note.hidden = state.hidden || (!state.complete && state.stepId !== 'stock-quantity');
        note.textContent = publicExampleTranslations[locale.current][`${prefix}.tutorialNote`];
        if (!note.isConnected) host.current?.querySelector('.demo-action-tutorial__bar')?.append(note);
        if (!recoveryMessage.isConnected) host.current?.querySelector('.demo-action-tutorial__bar')?.append(recoveryMessage);
        adapter.current?.stateChanged(state);
      },
    });
    controller.current = instance;
    adapter.current = createInventoryTutorialAdapter({ controller: instance, session: () => currentSession.current,
      surface: () => ({ grid: training.current?.getGrid() ?? null, root: training.current?.getRoot() ?? null }),
      host: () => host.current,
      language: () => locale.current, recovery: setErrorKey,
      presentation: (ordered, status) => {
        if (orderedRows.current === ordered && standardStatus.current === status) return;
        orderedRows.current = ordered;
        standardStatus.current = status;
        instance.refresh();
      },
    });
    return () => {
      active = false;
      loaded.current?.resolve(false); loaded.current = null;
      restored.current?.(false); restored.current = null;
      instance.destroy();
      adapter.current?.destroy(); adapter.current = null;
      controller.current = null;
      note.remove();
      recoveryMessage.remove(); recoveryElement.current = null;
      clearHighlights();
      const pending = currentSession.current;
      currentSession.current = null;
      void pending?.release().catch(error => console.error('[React tutorial] Session cleanup failed', error));
    };
  }, []);

  useEffect(() => { controller.current?.setLocale(language); adapter.current?.refreshResults(); }, [language]);
  useEffect(() => {
    const message = recoveryElement.current;
    if (!message) return;
    message.hidden = !errorKey;
    message.textContent = errorKey ? supplierCopy(publicExampleTranslations[language][errorKey], supplierReference(training.current?.getGrid() ?? null)) : '';
  }, [errorKey, language]);

  return <>
    <TableGuideAccordion language={language} guideRef={guide} tutorial={{ enabled: tutorialEnabled, active: visible, busy: transitioning, finished, launcher, onLaunch: () => { void controller.current?.restart(); } }} />
    <div className="react-inventory-tutorial-host demo-inventory-tutorial" ref={host} />
    {errorKey && !visible && <p role="status">{publicExampleTranslations[language][errorKey]}</p>}
    <InventoryShell language={language} sessionRef={ordinary} suspended={Boolean(session) || transitioning} />
    {session && <InventoryShell key={session.id} language={language} tutorial tutorialEvents={tutorialEvents} request={session.request} requestSignal={session.signal} sessionRef={training} onLoaded={success => {
      if (currentSession.current?.id !== session.id || loaded.current?.id !== session.id) return;
      loaded.current.resolve(success); loaded.current = null;
    }} />}
  </>;
}
