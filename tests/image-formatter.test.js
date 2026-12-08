import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { formatters } from '../src/lib/formatters.js';
import { normalizeImages } from '../src/lib/image-model.js';
import { getImagePreviewMetadata, getImageViewerMetadata, getImageViewerOpenOn, getImageViewerClass } from '../src/lib/image-renderer.js';
import { getImagePreviewPosition, hasImagePreviewFormatter } from '../src/lib/image-preview-runtime.js';

const createElement = tagName => ({
    tagName: tagName.toUpperCase(),
    children: [],
    style: {},
    attributes: {},
    listeners: {},
    className: '',
    textContent: '',
    append(...children) {
        children.forEach(child => {
            child.parent = this;
            this.children.push(child);
        });
    },
    addEventListener(type, handler) { this.listeners[type] = handler; },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    getAttribute(name) { return this.attributes[name] ?? null; },
    replaceWith(replacement) {
        const index = this.parent.children.indexOf(this);
        replacement.parent = this.parent;
        this.parent.children[index] = replacement;
    },
    dispatch(type) { this.listeners[type]?.(); }
});

const cell = value => ({ getValue: () => value });
let originalDocument;

beforeEach(() => {
    originalDocument = globalThis.document;
    globalThis.document = { createElement };
});

afterEach(() => {
    globalThis.document = originalDocument;
});

describe('public image formatter', () => {
    test('validates options without accessing the DOM', () => {
        delete globalThis.document;
        expect(() => formatters.image()).not.toThrow();
        expect(() => formatters.image({ width: 24, height: 32, fit: 'cover', preview: false, viewer: false })).not.toThrow();
        for (const options of [null, [], { width: 0 }, { height: Infinity }, { fit: 'fill' }, { preview: 1 }, { viewer: 'yes' }, { viewerContext: null }, { viewerContext: 'yes' }, { viewerClass: null }, { viewerClass: '' }, { viewerClass: '9bad' }, { viewerClass: 'good .bad' }, { viewerClass: 'good\u00a0bad' }, { viewerClass: '\u00a0good' }, { locale: 'fr' }, { locale: null }, { unknown: true }]) {
            expect(() => formatters.image(options)).toThrow(TypeError);
        }
    });

    test('keeps normalized viewer classes per formatter and ignores them when viewer is disabled', () => {
        const styled = formatters.image({ viewerClass: ' catalog-viewer\t_alt ' })(cell('/one.jpg'));
        const plain = formatters.image()(cell('/one.jpg'));
        const disabled = formatters.image({ viewer: false, viewerClass: 'catalog-viewer' })(cell('/one.jpg'));
        expect(getImageViewerClass(styled)).toBe('catalog-viewer _alt');
        expect(getImageViewerClass(plain)).toBeUndefined();
        expect(getImageViewerClass(disabled)).toBeUndefined();
    });

    test('defaults to double-click opening and accepts the single-click compatibility mode', () => {
        const defaultImage = formatters.image()(cell('/one.jpg'));
        const singleClickImage = formatters.image({ openOn: 'singleClick', preview: false })(cell('/one.jpg'));
        const previewOnly = formatters.image({ viewer: false, openOn: 'singleClick' })(cell('/one.jpg'));

        expect(getImageViewerOpenOn(defaultImage)).toBe('doubleClick');
        expect(getImageViewerOpenOn(singleClickImage)).toBe('singleClick');
        expect(getImagePreviewMetadata(singleClickImage)).toBeUndefined();
        expect(getImageViewerMetadata(singleClickImage)).toHaveLength(1);
        expect(getImagePreviewMetadata(previewOnly)).toMatchObject({ src: '/one.jpg' });
        expect(getImageViewerMetadata(previewOnly)).toBeUndefined();
        expect(getImageViewerOpenOn(previewOnly)).toBeUndefined();
        expect(() => formatters.image({ openOn: 'click' })).toThrow(TypeError);
    });

    test('localizes each formatter independently and counts valid images', () => {
        const en = formatters.image({ locale: 'en' });
        const it = formatters.image();
        expect(en(cell(null)).children[0].textContent).toBe('No image');
        expect(it(cell(null)).children[0].textContent).toBe('Nessuna immagine');
        const two = en(cell([{ src: '/a', alt: 'First' }, { src: 'javascript:bad' }, { src: '/b' }]));
        expect(two.getAttribute('aria-label')).toBe('Open gallery of 2 images: First');
        expect(two.children[1].getAttribute('aria-label')).toBe('1 additional image');
        expect(en(cell([{ src: '/a' }, { src: '/b' }, { src: '/c' }])).children[1].getAttribute('aria-label')).toBe('2 additional images');
        expect(it(cell([{ src: '/a' }, { src: '/b' }])).children[1].getAttribute('aria-label')).toBe('1 immagine aggiuntiva');
        const image = en(cell({ src: '/a', thumbnail: '/b' }));
        image.children[0].dispatch('error');
        expect(image.children[0].src).toBe('/a');
        image.children[0].dispatch('error');
        expect(image.children[0].textContent).toBe('Image unavailable');
    });

    test('normalizes supported values, filters invalid entries and preserves source data and order', () => {
        const source = Object.freeze([
            Object.freeze({ src: '/first.jpg', thumbnail: './thumb.jpg', alt: '<b>first</b>', caption: '<script>x</script>' }),
            Object.freeze({ src: 'javascript:alert(1)' }),
            Object.freeze({ src: 'https://example.test/second.jpg' }),
            Object.freeze({ src: 'ftp://example.test/third.jpg' }),
            '/array-string.jpg',
            Object.freeze({ src: '/third.jpg', thumbnail: 'data:image/svg+xml,bad' })
        ]);
        const normalized = normalizeImages(source);
        expect(normalized.map(item => item.src)).toEqual(['/first.jpg', 'https://example.test/second.jpg', '/third.jpg']);
        expect(normalized[0]).toEqual({ src: '/first.jpg', thumbnail: './thumb.jpg', alt: '<b>first</b>', caption: '<script>x</script>' });
        expect(normalized[2]).toEqual({ src: '/third.jpg', alt: '', caption: '' });
        expect(normalized[0]).not.toBe(source[0]);
        expect(source[0].caption).toBe('<script>x</script>');
        expect(normalizeImages('/single.jpg')).toHaveLength(1);
        expect(normalizeImages({ src: 'http://example.test/a.jpg' })).toHaveLength(1);
        for (const value of [null, undefined, [], '', 'javascript:alert(1)', 'data:image/png,broken', { src: 7 }]) {
            expect(normalizeImages(value)).toEqual([]);
        }
    });

    test('renders first valid thumbnail, textual metadata and count without eager loading other originals', () => {
        const value = [
            { src: 'javascript:alert(1)' },
            { src: '/first.jpg', thumbnail: '/thumb.jpg', alt: '<img onerror=alert(1)>', caption: '<b>caption</b>' },
            { src: '/second.jpg' },
            { src: '/third.jpg' },
            { src: '/fourth.jpg' }
        ];
        const result = formatters.image()(cell(value));
        expect(result.tagName).toBe('BUTTON');
        expect(result.type).toBe('button');
        expect(getImageViewerMetadata(result)).toHaveLength(4);
        expect(result.style).toMatchObject({ width: '48px', height: '68px' });
        const [image, badge] = result.children;
        expect(image.src).toBe('/thumb.jpg');
        expect(image.loading).toBe('lazy');
        expect(image.style.objectFit).toBe('contain');
        expect(image.alt).toBe('<img onerror=alert(1)>');
        expect(badge.textContent).toBe('+3');
        expect(badge.getAttribute('aria-label')).toBe('3 immagini aggiuntive');
        expect(result.children).toHaveLength(2);
        expect(result.children.filter(child => child.tagName === 'IMG').map(child => child.src)).toEqual(['/thumb.jpg']);
    });

    test('uses one fallback from thumbnail to original, then shows an error', () => {
        const result = formatters.image({ width: 60, height: 40, fit: 'cover' })(cell({ src: '/original.jpg', thumbnail: '/missing.jpg' }));
        const image = result.children[0];
        expect(image.style.objectFit).toBe('cover');
        image.dispatch('error');
        expect(image.src).toBe('/original.jpg');
        image.dispatch('error');
        expect(result.children[0].textContent).toBe('Immagine non disponibile');
        expect(result.children[0].className).toContain('amb-image-placeholder--error');
        const noRetry = formatters.image()(cell('/missing.jpg'));
        noRetry.children[0].dispatch('error');
        expect(noRetry.children[0].textContent).toBe('Immagine non disponibile');
    });

    test('returns fresh nodes on rerender and a non-interactive placeholder for empty values', () => {
        const formatter = formatters.image();
        const first = formatter(cell([]));
        const second = formatter(cell(null));
        const one = formatter(cell('/one.jpg'));
        expect(first).not.toBe(second);
        expect(first.children[0].textContent).toBe('Nessuna immagine');
        expect(first.tagName).toBe('SPAN');
        expect(first.children[0].tagName).toBe('SPAN');
        expect(one.children).toHaveLength(1);
        expect(one.children[0].tagName).toBe('IMG');
        expect(one.children[0].getAttribute('tabindex')).toBeNull();
        expect(one.tagName).toBe('BUTTON');
        expect(getImagePreviewMetadata(one)).toMatchObject({ src: '/one.jpg' });
        const previewOnly = formatters.image({ viewer: false })(cell('/one.jpg'));
        expect(previewOnly.tagName).toBe('SPAN');
        expect(previewOnly.tabIndex).toBe(0);
        const disabled = formatters.image({ preview: false })(cell('/one.jpg'));
        expect(disabled.tabIndex).toBeUndefined();
        expect(getImagePreviewMetadata(disabled)).toBeUndefined();
        expect(disabled.tagName).toBe('BUTTON');
        const viewDisabled = formatters.image({ preview: false, viewer: false })(cell('/one.jpg'));
        expect(viewDisabled.tagName).toBe('SPAN');
        expect(getImageViewerMetadata(viewDisabled)).toBeUndefined();
        expect(hasImagePreviewFormatter([{ formatter }])).toBe(true);
        expect(hasImagePreviewFormatter([{ columns: [{ formatter }] }])).toBe(true);
        expect(hasImagePreviewFormatter([{ formatter: formatters.text() }])).toBe(false);
    });

    test('positions the preview within viewport margins at every edge', () => {
        const overlay = { width: 200, height: 150 };
        const viewport = { width: 500, height: 400 };
        expect(getImagePreviewPosition({ left: 8, right: 56, top: 8, bottom: 76 }, overlay, viewport))
            .toEqual({ left: 66, top: 86 });
        expect(getImagePreviewPosition({ left: 444, right: 492, top: 324, bottom: 392 }, overlay, viewport))
            .toEqual({ left: 234, top: 164 });
        const smaller = { width: 180, height: 150 };
        const cramped = getImagePreviewPosition({ left: 140, right: 188, top: 100, bottom: 168 }, smaller, { width: 220, height: 180 });
        expect(cramped.left).toBeGreaterThanOrEqual(12);
        expect(cramped.left + smaller.width).toBeLessThanOrEqual(220 - 12);
        expect(cramped.top).toBeGreaterThanOrEqual(12);
    });
});
