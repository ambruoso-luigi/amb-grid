import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createDemoActionTutorial } from '../../../../src/demo/components/demo-action-tutorial.js';
import '../../../../src/demo/components/demo-tutorial-effects.css';
import { publicExampleTranslations } from '../../../../src/demo/example-copy.js';
import { InventoryShell, type InventoryShellHandle } from './InventoryShell';
import { TableGuideAccordion, type TableGuideHandle } from './TableGuideAccordion';
import { createTutorialSession, type TutorialSession } from '../tutorial-session';
import { REACT_INVENTORY_TUTORIAL_ENABLED, REACT_INVENTORY_TUTORIAL_ID, reactInventoryTutorialPrefix as prefix, reactInventoryTutorialSteps } from '../react-inventory-tutorial';

type Language = 'it' | 'en';

export function InventoryWorkspace({ language, tutorialEnabled = REACT_INVENTORY_TUTORIAL_ENABLED }: { language: Language; tutorialEnabled?: boolean }) {
  const launcher = useRef<HTMLButtonElement | null>(null);
  const host = useRef<HTMLDivElement | null>(null);
  const guide = useRef<TableGuideHandle | null>(null);
  const ordinary = useRef<InventoryShellHandle | null>(null);
  const training = useRef<InventoryShellHandle | null>(null);
  const controller = useRef<ReturnType<typeof createDemoActionTutorial> | null>(null);
  const currentSession = useRef<TutorialSession | null>(null);
  const loaded = useRef<((success: boolean) => void) | null>(null);
  const restored = useRef<((success: boolean) => void) | null>(null);
  const [session, setSession] = useState<TutorialSession | null>(null);
  const [transitioning, setTransitioning] = useState(false);
  const [visible, setVisible] = useState(false);
  const [restoreVersion, setRestoreVersion] = useState(0);
  const focusLauncher = useRef(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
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

  useEffect(() => {
    if (!host.current || !launcher.current) return;
    let active = true;
    const note = document.createElement('p');
    note.className = 'demo-main-tutorial-note';
    const clearHighlights = () => {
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
        const ready = new Promise<boolean>(resolve => { loaded.current = resolve; });
        setSession(next);
        const success = await ready;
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
    const instance = createDemoActionTutorial({
      host: host.current, variant: 'crud', initiallyHidden: true, externalOpenButton: launcher.current,
      panelId: REACT_INVENTORY_TUTORIAL_ID, locale: locale.current, tutorialCopyPrefix: prefix,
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
        else focusLauncher.current = true;
      },
      onStateChange: (state: { hidden: boolean; destroyed: boolean }) => {
        if (!active) return;
        setVisible(!state.hidden && !state.destroyed);
        note.hidden = state.hidden;
        note.textContent = publicExampleTranslations[locale.current][`${prefix}.tutorialNote`];
        if (!note.isConnected) host.current?.querySelector('.demo-action-tutorial__bar')?.append(note);
      },
    });
    controller.current = instance;
    return () => {
      active = false;
      loaded.current?.(false); loaded.current = null;
      restored.current?.(false); restored.current = null;
      instance.destroy();
      controller.current = null;
      note.remove();
      clearHighlights();
      const pending = currentSession.current;
      currentSession.current = null;
      void pending?.release().catch(error => console.error('[React tutorial] Session cleanup failed', error));
    };
  }, []);

  useEffect(() => { controller.current?.setLocale(language); }, [language]);

  return <>
    <TableGuideAccordion language={language} guideRef={guide} tutorial={{ enabled: tutorialEnabled, active: visible, busy: transitioning, launcher, onLaunch: () => { void controller.current?.restart(); } }} />
    <div className="react-inventory-tutorial-host demo-inventory-tutorial" ref={host} />
    {errorKey && <p role="status">{publicExampleTranslations[language][errorKey]}</p>}
    <InventoryShell language={language} sessionRef={ordinary} suspended={Boolean(session) || transitioning} />
    {session && <InventoryShell key={session.id} language={language} tutorial request={session.request} requestSignal={session.signal} sessionRef={training} onLoaded={success => { loaded.current?.(success); loaded.current = null; }} />}
  </>;
}
