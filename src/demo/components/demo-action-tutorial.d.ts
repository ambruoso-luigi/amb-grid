export type TutorialContext = { generation: number; stepId: string; actionIndex?: number };
export type TutorialState = {
    stepId: string | null; actionIndex: number; hidden: boolean; complete: boolean;
    resetting: boolean; restartFailed: boolean; destroyed: boolean; beforeRestartPending?: boolean;
};
export type TutorialAction = {
    actionId: string; instructionKey: string; resultKey?: string; successKey?: string;
    isComplete: (payload: unknown) => boolean;
};
export type TutorialStep = { id: string; titleKey?: string } & (TutorialAction | { actions: TutorialAction[] });
type ApplicationAction = () => boolean | void | Promise<boolean | void>;
export function createDemoActionTutorial(options: {
    host: HTMLElement; steps: TutorialStep[]; locale?: 'it' | 'en'; titleKey: string; completedKey?: string;
    onBeforeRestart?: ApplicationAction; onRestart?: ApplicationAction;
    onBeforeSkip?: ApplicationAction; onSkipSuccess?: () => void;
    onStateChange?: (state: TutorialState) => void;
    onCompleteAction?: (action: { openGuide: boolean }) => boolean | Promise<boolean>;
    onCompleteSuccess?: (action: { openGuide: boolean }) => void;
    variant?: 'default' | 'crud'; tutorialCopyPrefix?: string; initiallyHidden?: boolean;
    externalOpenButton?: HTMLElement | null; panelId?: string;
    instructionKeyFor?: (step: TutorialStep, action: TutorialAction) => string | undefined;
    translations?: Partial<Record<'it' | 'en', Record<string, string>>>;
}): {
    capture: () => TutorialContext | null;
    notify: (actionId: string, payload: unknown, context: TutorialContext | null) => boolean;
    setLocale: (locale: 'it' | 'en') => void;
    skip: () => boolean | void | Promise<boolean>;
    reopen: () => void;
    restart: () => boolean | void | Promise<boolean>;
    destroy: () => void;
    refresh: () => void;
};
