import { demoIcon } from '../demo-icons.js';
import { publicExampleTranslations } from '../example-copy.js';
import './demo-tutorial-context.css';

let sequence = 0;

/** Presentational assistance owned by one dialog session. */
export function createDemoTutorialContext({ container, before, control, locale = 'it', palette = 'blue', instruction }) {
    const root = document.createElement('div');
    const icon = document.createElement('span');
    const content = document.createElement('div');
    const label = document.createElement('div');
    const text = document.createElement('p');
    root.className = `demo-tutorial-context demo-tutorial-context--${palette}`;
    icon.className = 'demo-tutorial-context__icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = demoIcon('tutorialCap', { size: 22, strokeWidth: 2.2 });
    content.className = 'demo-tutorial-context__content';
    label.className = 'demo-tutorial-context__label';
    text.className = 'demo-tutorial-context__instruction';
    text.id = `demo-tutorial-context-${++sequence}`;
    content.append(label, text);
    root.append(icon, content);
    container.insertBefore(root, before || null);
    const ids = (control?.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    if (control) control.setAttribute('aria-describedby', [...ids, text.id].join(' '));
    let destroyed = false;
    const update = ({ locale: nextLocale, instruction: nextInstruction }) => {
        if (destroyed) return;
        label.textContent = publicExampleTranslations[nextLocale === 'en' ? 'en' : 'it']['demoTutorialContext.label'];
        const nodes = nextInstruction.split(/(\[\[[^\]]+\]\])/g).filter(Boolean).map(part => {
            if (!part.startsWith('[[')) return document.createTextNode(part);
            const strong = document.createElement('strong');
            strong.textContent = part.slice(2, -2);
            return strong;
        });
        text.replaceChildren(...nodes);
    };
    update({ locale, instruction });
    return {
        update,
        destroy() {
            if (destroyed) return;
            destroyed = true;
            if (control) {
                const remaining = (control.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== text.id);
                if (remaining.length) control.setAttribute('aria-describedby', remaining.join(' '));
                else control.removeAttribute('aria-describedby');
            }
            root.remove();
        }
    };
}

/** The lookup search is the stable insertion point used by demo adapters. */
export function createLookupTutorialContext(dialog, options) {
    const search = dialog.search;
    if (!search?.parentElement) return null;
    return createDemoTutorialContext({ ...options, container: search.parentElement, before: search, control: search });
}
