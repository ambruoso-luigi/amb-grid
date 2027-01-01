import { AMB } from '../index.js';
import { createDemoColumnGuide } from './utils/demo-column-guide.js';
import { createDemoCommandGuideToolbar } from './utils/demo-command-guide-toolbar.js';
import { createDemoActionTutorial } from './components/demo-action-tutorial.js';
import { publicExampleTranslations } from './example-copy.js';
import { demoIcon } from './demo-icons.js';
import { imagePreviewViewerCatalog } from './image-preview-viewer-catalog.js';
import './image-preview-viewer.css';

const prefix = 'examples.imagePreviewViewer';
const language = () => document.documentElement.lang === 'en' ? 'en' : 'it';
const translate = (locale, key) => publicExampleTranslations[locale][`${prefix}.${key}`];
const translateKey = (locale, key) => publicExampleTranslations[locale][key];
const photo = (locale, id) => {
    const entry = imagePreviewViewerCatalog.photographs[id];
    return {
        src: entry.assetUrl,
        alt: translateKey(locale, entry.formatter.altKey),
        caption: translateKey(locale, entry.formatter.captionKey)
    };
};
const imageRows = locale => imagePreviewViewerCatalog.collections.map(collection => ({
    id: collection.id,
    subject: translateKey(locale, collection.subjectKey),
    description: translateKey(locale, collection.descriptionKey),
    images: collection.photoIds.map(id => photo(locale, id))
}));

const imageFormatter = viewerContext => AMB.formatters.image({ width: 152, height: 96, fit: 'contain', preview: true, viewer: true, viewerClass: 'demo-image-example-viewer', viewerContext });
const descriptionFormatter = cell => {
    const note = document.createElement('span');
    note.className = 'demo-image-description-note';
    note.textContent = cell.getValue() ?? '';
    return note;
};

export default function imagePreviewViewer(app) {
    app.innerHTML = `
        <div class="demo-image-example">
            <div class="demo-crud-heading">
                <h2 data-i18n="${prefix}.title">Image Preview & Viewer</h2>
                <div class="demo-crud-heading__commands">
                    <button type="button" class="demo-crud-tutorial-launch" data-action="tutorial-launch" aria-controls="image-preview-viewer-tutorial" aria-expanded="false">${demoIcon('tutorialPlay', { size: 21, strokeWidth: 2.6 })}<span>Start tutorial</span></button>
            ${createDemoColumnGuide({
                summary: 'Image Preview & Viewer technical guide', summaryKey: `${prefix}.detailsTitle`,
                summaryIcon: 'guideText', variant: 'technical',
                intro: 'One read-only AMB.table uses the public image formatter to show local photos and galleries. The viewer and its controls are native to AMB Grid.', introKey: `${prefix}.detailsText`,
                points: [
                    { title: 'Preview and opening', titleKey: `${prefix}.point1Title`, description: 'Hover for a preview. Select the image cell and double-click or press Enter or Space to open the viewer.', descriptionKey: `${prefix}.detail1` },
                    { title: 'Gallery navigation', titleKey: `${prefix}.point2Title`, description: 'Browse the collection with the navigation buttons or left and right arrows.', descriptionKey: `${prefix}.detail2` },
                    { title: 'Zoom and natural size', titleKey: `${prefix}.point3Title`, description: 'Zoom using the controls, mouse wheel or arrow keys; use 1:1 for natural size and Reset for the fitted view.', descriptionKey: `${prefix}.detail3` },
                    { title: 'Captions', titleKey: `${prefix}.point4Title`, description: 'Each photo has a caption and image number.', descriptionKey: `${prefix}.detail4` },
                    { title: 'Keyboard and closing', titleKey: `${prefix}.point5Title`, description: 'Use Tab and Enter for controls; Esc closes the viewer and restores focus.', descriptionKey: `${prefix}.detail5` }
                ],
                columns: [
                    { title: 'Record ID', badge: 'ID', description: 'Unique identifier for each collection.', descriptionKey: `${prefix}.column.idDescription` },
                    { title: 'Subject', badge: 'TEXT', description: 'Short subject of the photo collection.', descriptionKey: `${prefix}.column.subjectDescription` },
                    { title: 'Images', badge: 'IMAGE', description: 'Thumbnail, preview and native viewer for one or more photos.', descriptionKey: `${prefix}.column.imagesDescription` },
                    { title: 'Description', badge: 'TEXT', description: 'Brief context for the photograph or group.', descriptionKey: `${prefix}.column.descriptionDescription` }
                ]
            })}
                </div>
            </div>
            <p class="demo-note" data-i18n="${prefix}.intro">Explore three photo collections featuring thirteen images of great cities, Italian landscapes, and vintage objects. Select an image cell, then double-click or press Enter or Space to open its gallery.</p>
            <div class="demo-action-tutorial-host"></div>
            <div class="demo-table-workbench">
                <div class="demo-command-guide-host"></div>
                <div id="image-preview-viewer-table" class="demo-business-grid demo-business-grid--viewport demo-image-grid"></div>
            </div>
        </div>
    `;

    let currentLocale = language();
    let destroyed = false;
    let grid = null;
    let tutorialState = null;
    let tutorialStarted = false;
    let highlightedControl = null;
    let scenarioGeneration = 0;
    let contextSession = null;
    let pendingLocaleRefresh = false;
    const panelHome = app.querySelector('.demo-action-tutorial-host');
    const tutorialLaunch = app.querySelector('[data-action="tutorial-launch"]');
    const tutorialLaunchLabel = tutorialLaunch.querySelector('span');
    const technicalGuide = app.querySelector('.demo-crud-heading .demo-disclosure--technical');
    let activeSession = null;
    const tutorial = createDemoActionTutorial({
        host: panelHome,
        variant: 'crud', tutorialCopyPrefix: prefix,
        initiallyHidden: true, externalOpenButton: tutorialLaunch, panelId: 'image-preview-viewer-tutorial',
        locale: currentLocale,
        titleKey: `${prefix}.tutorialTitle`,
        completedKey: `${prefix}.tutorialCompleted`,
        onRestart: resetTutorialScenario,
        onBeforeSkip: closeTutorialContext,
        instructionKeyFor: step => contextSession ? `${prefix}.${{ 'navigate-city': 'tutorialGalleryViewer', 'close-city': 'tutorialCloseCity', 'zoom-seaside': 'tutorialZoomViewer', 'close-seaside': 'tutorialCloseSeaside', 'natural-size-retro': 'tutorialNaturalSizeViewer', 'close-retro': 'tutorialCloseRetro' }[step.id]}` : undefined,
        onSkipSuccess: () => {
            const previous = { 'close-city': 'navigate-city', 'close-seaside': 'zoom-seaside', 'close-retro': 'natural-size-retro' }[tutorialState?.stepId];
            if (previous) tutorial.rewind(previous);
        },
        onCompleteAction: () => true,
        onCompleteSuccess: finishTutorial,
        onStateChange: state => {
            tutorialState = state;
            tutorialLaunch.hidden = !state.hidden;
            tutorialLaunch.setAttribute('aria-expanded', String(!state.hidden));
            syncTutorialLaunchLabel();
            syncTutorialHighlight();
        },
        steps: [
            {
                id: 'navigate-city', actionId: 'city-viewed', instructionKey: `${prefix}.tutorialGallery`,
                isComplete: ({ galleryId, tokyoAfterNewYork }) => galleryId === 'CITY-001' && tokyoAfterNewYork === true
            },
            { id: 'close-city', actionId: 'viewer-closed', instructionKey: `${prefix}.tutorialCloseCity`, isComplete: ({ galleryId }) => galleryId === 'CITY-001' },
            {
                id: 'zoom-seaside', actionId: 'seaside-zoomed', instructionKey: `${prefix}.tutorialZoom`,
                isComplete: ({ galleryId, zoomed }) => galleryId === 'SEA-001' && zoomed === true
            },
            { id: 'close-seaside', actionId: 'viewer-closed', instructionKey: `${prefix}.tutorialCloseSeaside`, isComplete: ({ galleryId }) => galleryId === 'SEA-001' },
            {
                id: 'natural-size-retro', actionId: 'retro-sized', instructionKey: `${prefix}.tutorialNaturalSize`,
                isComplete: ({ galleryId, naturalSize }) => galleryId === 'RETRO-001' && naturalSize === true
            },
            { id: 'close-retro', actionId: 'viewer-closed', instructionKey: `${prefix}.tutorialCloseRetro`, isComplete: ({ galleryId }) => galleryId === 'RETRO-001' }
        ]
    });
    const tutorialPanel = panelHome.querySelector('.demo-action-tutorial');
    const panelNextSibling = tutorialPanel.nextSibling;
    const commandGuideToolbar = createDemoCommandGuideToolbar(app, { profile: 'imageReadonly' });
    grid = AMB.table({
        selector: '#image-preview-viewer-table', toolbar: { buttons: [commandGuideToolbar.button] }, layout: 'fitColumns', data: imageRows(currentLocale),
        columns: [
            { title: translate(currentLocale, 'column.id'), field: 'id', minWidth: 78, widthGrow: 0.55, cssClass: 'demo-cell--passive' },
            { title: translate(currentLocale, 'column.subject'), field: 'subject', minWidth: 112, widthGrow: 1.15, cssClass: 'demo-cell--passive' },
            { title: translate(currentLocale, 'column.images'), field: 'images', minWidth: 180, widthGrow: 1.2, formatter: imageFormatter(viewerContext) },
            { title: translate(currentLocale, 'column.description'), field: 'description', minWidth: 175, widthGrow: 1.65, formatter: descriptionFormatter, variableHeight: true, cssClass: 'demo-cell--passive' }
        ]
    });
    commandGuideToolbar.mount();
    tutorialLaunch.addEventListener('click', handleTutorialLaunch);
    grid.table.on('renderComplete', syncTutorialHighlight);
    grid.table.on('scrollVertical', syncTutorialHighlight);
    grid.table.on('scrollHorizontal', syncTutorialHighlight);
    syncTutorialHighlight();

    const currentSession = event => {
        const session = activeSession;
        return !destroyed && session && session.generation === scenarioGeneration
            && event.sessionId === session.sessionId && event.rowId === session.rowId
            && event.field === session.field ? session : null;
    };
    const updateGuidedCaption = event => {
        const session = currentSession(event);
        const root = session?.element.closest('.amb-image-viewer');
        const title = root?.querySelector('.viewer-title');
        if (!title) return;
        const counter = translate(currentLocale, 'viewerCount')
            .replace('{current}', String(event.index + 1)).replace('{total}', String(event.count));
        const collection = imagePreviewViewerCatalog.collections.find(item => item.id === session.rowId);
        const photoId = collection?.photoIds[event.index];
        const altKey = imagePreviewViewerCatalog.photographs[photoId]?.formatter.altKey;
        const caption = altKey ? translateKey(currentLocale, altKey) : event.currentImage.alt;
        title.dataset.demoImageCount = counter;
        title.textContent = caption;
        title.setAttribute('role', 'status');
        title.setAttribute('aria-live', 'polite');
        title.setAttribute('aria-label', `${counter} — ${caption}`);
        session.element.dataset.imageError = String(event.loadState === 'error');
    };
    const advanceSession = (session, action, payload, expectedStep) => {
        if (tutorial.notify(action, payload, session.context) && tutorialState?.stepId === expectedStep) {
            session.context = tutorial.capture();
        }
    };
    const subscriptions = [
        grid.onImageViewer('opened', event => {
            if (!contextSession || !event.hasContext || event.sessionId !== contextSession.sessionId
                || event.rowId !== contextSession.rowId || event.field !== contextSession.field
                || contextSession.generation !== scenarioGeneration) return;
            activeSession = contextSession;
            activeSession.opened = true;
            updateGuidedCaption(event);
            reserveInstructionSpace(activeSession);
            clearTutorialHighlight();
        }),
        grid.onImageViewer('imageChanged', updateGuidedCaption),
        grid.onImageViewer('error', updateGuidedCaption),
        grid.onImageViewer('imageLoaded', event => {
            const session = currentSession(event);
            updateGuidedCaption(event);
            if (!session || session.field !== 'images' || session.rowId !== 'CITY-001'
                || session.context?.stepId !== 'navigate-city' || event.loadState !== 'loaded') return;
            if (event.index === 0) session.newYorkViewed = true;
            if (event.index === 1 && session.newYorkViewed) {
                session.tokyoAfterNewYork = true;
                advanceSession(session, 'city-viewed', { galleryId: session.rowId, tokyoAfterNewYork: true }, 'close-city');
            }
        }),
        grid.onImageViewer('zoomed', event => {
            const session = currentSession(event);
            if (session?.field === 'images' && session.rowId === 'SEA-001'
                && session.context?.stepId === 'zoom-seaside' && event.loadState === 'loaded'
                && event.origin === 'user' && event.ratio > event.previousRatio
                && Number.isFinite(event.initialZoomRatio) && event.ratio > event.initialZoomRatio + 0.001) {
                session.zoomed = true;
                advanceSession(session, 'seaside-zoomed', { galleryId: session.rowId, zoomed: true }, 'close-seaside');
            }
        }),
        grid.onImageViewer('action', event => {
            const session = currentSession(event);
            if (session?.field === 'images' && session.rowId === 'RETRO-001'
                && session.context?.stepId === 'natural-size-retro' && event.action === 'actualSize'
                && event.origin === 'user' && event.index === 0 && event.loadState === 'loaded'
                && event.reachedActualSize) {
                session.naturalSize = true;
                advanceSession(session, 'retro-sized', { galleryId: session.rowId, naturalSize: true }, 'close-retro');
            }
        }),
        grid.onImageViewer('closed', event => {
            const session = currentSession(event);
            if (!session) {
                if (!destroyed && pendingLocaleRefresh && !grid.getImageViewerState()) {
                    pendingLocaleRefresh = false;
                    void grid.setData(imageRows(currentLocale));
                }
                return;
            }
            activeSession = null;
            tutorialPanel.querySelector('.demo-action-tutorial__instruction').style.minHeight = '';
            tutorial.notify('viewer-closed', { galleryId: session.rowId, tokyoAfterNewYork: session.tokyoAfterNewYork,
                zoomed: session.zoomed, naturalSize: session.naturalSize }, session.context);
            syncTutorialHighlight();
            if (pendingLocaleRefresh) { pendingLocaleRefresh = false; void grid.setData(imageRows(currentLocale)); }
        })
    ];

    const updateHeader = (field, key) => {
        const title = app.querySelector(`#image-preview-viewer-table .tabulator-col[tabulator-field="${field}"] .tabulator-col-title`);
        if (title) title.textContent = translate(currentLocale, key);
    };
    const onLanguageChange = event => {
        const nextLocale = event.detail?.language === 'en' ? 'en' : 'it';
        if (destroyed || nextLocale === currentLocale) return;
        currentLocale = nextLocale;
        syncTutorialLaunchLabel();
        const headers = [['id', 'column.id'], ['subject', 'column.subject'], ['description', 'column.description'], ['images', 'column.images']];
        headers.forEach(([field, key]) => updateHeader(field, key));
        const viewerState = grid.getImageViewerState();
        if (viewerState) {
            pendingLocaleRefresh = true;
            updateGuidedCaption(viewerState);
            if (activeSession) reserveInstructionSpace(activeSession);
        }
        else void grid.setData(imageRows(currentLocale));
    };
    window.addEventListener('amb-demo-language-change', onLanguageChange);
    const onResize = () => { if (activeSession) reserveInstructionSpace(activeSession); };
    window.addEventListener('resize', onResize);

    return {
        destroy() {
            if (destroyed) return;
            destroyed = true;
            scenarioGeneration += 1;
            grid.closeImageViewer();
            clearTutorialHighlight();
            tutorialLaunch.removeEventListener('click', handleTutorialLaunch);
            grid.table.off('renderComplete', syncTutorialHighlight);
            grid.table.off('scrollVertical', syncTutorialHighlight);
            grid.table.off('scrollHorizontal', syncTutorialHighlight);
            subscriptions.forEach(unsubscribe => unsubscribe());
            activeSession = null;
            window.removeEventListener('amb-demo-language-change', onLanguageChange);
            window.removeEventListener('resize', onResize);
            commandGuideToolbar.destroy();
            tutorial.destroy();
            grid.destroy();
        }
    };

    function syncTutorialLaunchLabel() {
        tutorialLaunchLabel.textContent = translate(language(), tutorialStarted ? 'tutorialResume' : 'tutorialStart');
    }

    function handleTutorialLaunch() {
        if (destroyed || !tutorialState?.hidden) return;
        tutorialLaunch.setAttribute('data-demo-crud-rays-consumed', '');
        const resuming = tutorialStarted;
        tutorialStarted = true;
        if (resuming) tutorial.reopen();
        else void tutorial.restart();
    }

    function reserveInstructionSpace(session) {
        const instruction = session.element.querySelector('.demo-action-tutorial__instruction');
        if (!instruction?.isConnected) return;
        const keys = {
            'CITY-001': ['tutorialGalleryViewer', 'tutorialCloseCity'],
            'SEA-001': ['tutorialZoomViewer', 'tutorialCloseSeaside'],
            'RETRO-001': ['tutorialNaturalSizeViewer', 'tutorialCloseRetro']
        }[session.rowId];
        if (!keys) return;
        const probe = instruction.cloneNode(false);
        probe.setAttribute('aria-hidden', 'true');
        Object.assign(probe.style, { position: 'fixed', visibility: 'hidden', pointerEvents: 'none',
            width: `${instruction.getBoundingClientRect().width}px`, minHeight: '0', height: 'auto',
            maxHeight: 'none', boxSizing: 'border-box', top: '0', left: '0', animation: 'none' });
        instruction.parentElement.append(probe);
        let height = 0;
        try {
            for (const key of keys) {
                const nodes = translate(currentLocale, key).split(/(\[\[[^\]]+\]\])/g).filter(Boolean).map(part => {
                    if (!part.startsWith('[[')) return document.createTextNode(part);
                    const strong = document.createElement('strong');
                    strong.textContent = part.slice(2, -2);
                    return strong;
                });
                probe.replaceChildren(...nodes);
                height = Math.max(height, probe.getBoundingClientRect().height);
            }
        } finally { probe.remove(); }
        instruction.style.minHeight = `${height}px`;
    }

    function viewerContext({ images, rowData, sessionId, rowId, field }) {
        const expected = { 'navigate-city': 'CITY-001', 'zoom-seaside': 'SEA-001', 'natural-size-retro': 'RETRO-001' };
        const capture = tutorial.capture();
        if (destroyed || !tutorialStarted || !tutorialState || tutorialState.hidden || tutorialState.complete
            || tutorialState.resetting || !capture || !images.length || field !== 'images'
            || rowId !== expected[tutorialState.stepId] || rowData?.id !== rowId) return null;
        const session = { sessionId, rowId, field, context: capture, generation: scenarioGeneration,
            opened: false, newYorkViewed: false, tokyoAfterNewYork: false, zoomed: false, naturalSize: false };
        contextSession = session;
        const element = document.createElement('div');
        element.className = 'demo-image-tutorial-viewer';
        session.element = element;
        element.append(tutorialPanel);
        tutorial.refresh();
        return { element, cleanup() {
            if (contextSession !== session) return;
            contextSession = null;
            tutorialPanel.querySelector('.demo-action-tutorial__instruction').style.minHeight = '';
            if (!session.opened && activeSession === session) activeSession = null;
            if (panelNextSibling?.parentNode === panelHome) panelHome.insertBefore(tutorialPanel, panelNextSibling);
            else panelHome.append(tutorialPanel);
            if (!destroyed) { tutorial.refresh(); syncTutorialHighlight(); }
        } };
    }

    function closeTutorialContext() {
        scenarioGeneration += 1;
        activeSession = null;
        grid.closeImageViewer();
        return true;
    }

    async function resetTutorialScenario() {
        const generation = ++scenarioGeneration;
        activeSession = null;
        pendingLocaleRefresh = false;
        clearTutorialHighlight();
        grid.closeImageViewer();
        try {
            await grid.setData(imageRows(currentLocale));
            if (destroyed || generation !== scenarioGeneration) return false;
            syncTutorialHighlight();
            return true;
        } catch { return false; }
    }

    function finishTutorial({ openGuide }) {
        tutorialStarted = false;
        syncTutorialLaunchLabel();
        if (openGuide) {
            technicalGuide.open = true;
            technicalGuide.querySelector('summary').focus({ preventScroll: true });
        } else tutorialLaunch.focus({ preventScroll: true });
    }

    function clearTutorialHighlight() {
        highlightedControl?.classList.remove('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse', 'demo-crud-tutorial-target--rays');
        highlightedControl = null;
    }

    function syncTutorialHighlight() {
        if (!grid || destroyed || activeSession || !tutorialState || tutorialState.hidden || tutorialState.complete || tutorialState.resetting || tutorialState.restartFailed || tutorialState.destroyed) {
            clearTutorialHighlight();
            return;
        }
        const id = { 'navigate-city': 'CITY-001', 'zoom-seaside': 'SEA-001', 'natural-size-retro': 'RETRO-001' }[tutorialState.stepId];
        const target = grid.table.getRow(id)?.getCell('images')?.getElement()?.querySelector('.amb-image--viewable');
        if (target?.isConnected && target.getClientRects().length > 0) {
            if (highlightedControl === target && target.classList.contains('demo-crud-tutorial-target--pulse')) return;
            clearTutorialHighlight();
            target.classList.add('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse', 'demo-crud-tutorial-target--rays');
            highlightedControl = target;
        } else clearTutorialHighlight();
    }
}
