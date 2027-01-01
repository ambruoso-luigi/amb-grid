export type DemoTutorialLocale = 'it' | 'en';
export type DemoTutorialPalette = 'blue' | 'react' | 'angular';
export type DemoTutorialContext = {
    update(options: { locale: DemoTutorialLocale; instruction: string }): void;
    destroy(): void;
};
export function createDemoTutorialContext(options: {
    container: HTMLElement; before?: HTMLElement | null; control?: HTMLElement | null;
    locale?: DemoTutorialLocale; palette?: DemoTutorialPalette; instruction: string;
}): DemoTutorialContext;
export function createLookupTutorialContext(dialog: { search: HTMLInputElement | null }, options: {
    locale?: DemoTutorialLocale; palette?: DemoTutorialPalette; instruction: string;
}): DemoTutorialContext | null;
