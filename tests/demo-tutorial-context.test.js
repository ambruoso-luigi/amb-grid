import { afterEach, expect, test, vi } from 'vitest';
import { createDemoTutorialContext } from '../src/demo/components/demo-tutorial-context.js';

class Element {
    constructor(tag) { this.tag = tag; this.children = []; this.attributes = new Map(); this.textContent = ''; }
    append(...items) { for (const item of items) { item.parentElement = this; this.children.push(item); } }
    insertBefore(item, before) { item.parentElement = this; const i = this.children.indexOf(before); this.children.splice(i < 0 ? this.children.length : i, 0, item); }
    replaceChildren(...items) { this.children = []; this.append(...items); }
    setAttribute(name, value) { this.attributes.set(name, value); }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    removeAttribute(name) { this.attributes.delete(name); }
    remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(item => item !== this); }
}

afterEach(() => vi.unstubAllGlobals());

test('context bars update in place, preserve descriptions, and clean up independently', () => {
    vi.stubGlobal('document', { createElement: tag => new Element(tag), createTextNode: text => Object.assign(new Element('#text'), { textContent: text }) });
    const parent = new Element('div');
    const search = new Element('input');
    search.setAttribute('aria-describedby', 'existing');
    parent.append(search);
    const first = createDemoTutorialContext({ container: parent, before: search, control: search, locale: 'it', palette: 'angular', instruction: 'Usa [[CAP]].' });
    const root = parent.children[0];
    const text = root.children[1].children[1];
    expect(root.className).toContain('--angular');
    expect(root.children[0].getAttribute('aria-hidden')).toBe('true');
    expect(root.children[1].children[0].textContent).toBe('TUTORIAL INTERATTIVO');
    expect(text.children[1].tag).toBe('strong');
    expect(text.children[1].textContent).toBe('CAP');
    const second = createDemoTutorialContext({ container: parent, before: search, control: search, locale: 'en', instruction: 'Find [[code]].' });
    first.update({ locale: 'en', instruction: 'Choose [[Select]].' });
    expect(parent.children[0]).toBe(root);
    expect(root.children[1].children[0].textContent).toBe('INTERACTIVE TUTORIAL');
    expect(text.children[1].textContent).toBe('Select');
    first.destroy(); first.destroy();
    expect(parent.children).toHaveLength(2);
    expect(search.getAttribute('aria-describedby')).toContain('existing');
    expect(search.getAttribute('aria-describedby')).not.toContain(text.id);
    second.destroy();
    expect(search.getAttribute('aria-describedby')).toBe('existing');
});
