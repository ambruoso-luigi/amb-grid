import {
    ArrowRight,
    ArrowUpRight,
    Atom,
    Blocks,
    Box,
    CalendarDays,
    Check,
    ChevronDown,
    ChevronRight,
    CirclePlay,
    CircleHelp,
    ClipboardList,
    CodeXml,
    Component,
    Copy,
    Database,
    FileCode,
    FileJson,
    BookOpen,
    BookOpenText,
    GraduationCap,
    Globe,
    Home,
    Info,
    Keyboard,
    Layers,
    ListChecks,
    MonitorCog,
    MousePointerClick,
    Pencil,
    Package,
    Play,
    RotateCcw,
    Rows3,
    Save,
    Search,
    Server,
    ShieldCheck,
    Sparkles,
    Trash2,
    TriangleAlert,
    Undo2,
    Workflow,
    X
} from 'lucide';

export const demoIcons = {
    angular: Component,
    api: Server,
    arrowRight: ArrowRight,
    arrowUpRight: ArrowUpRight,
    autocomplete: Sparkles,
    backend: Database,
    crud: Workflow,
    date: CalendarDays,
    chevronDown: ChevronDown,
    chevronRight: ChevronRight,
    check: Check,
    close: X,
    copy: Copy,
    help: CircleHelp,
    delete: Trash2,
    edit: Pencil,
    framework: Blocks,
    github: CodeXml,
    globe: Globe,
    guide: BookOpen,
    guideText: BookOpenText,
    tutorialCap: GraduationCap,
    home: Home,
    info: Info,
    javascript: CodeXml,
    json: FileCode,
    keyboard: Keyboard,
    legacy: Box,
    lookup: Search,
    modern: MonitorCog,
    mousePointerClick: MousePointerClick,
    payload: FileJson,
    package: Package,
    tutorialPlay: Play,
    undo2: Undo2,
    warning: TriangleAlert,
    react: Atom,
    report: ClipboardList,
    rollback: RotateCcw,
    rotateCcw: RotateCcw,
    rowStates: Rows3,
    save: Save,
    selected: ListChecks,
    validation: ShieldCheck,
    video: CirclePlay,
    vue: Layers
};

const escapeAttribute = value => String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const stringifyAttributes = attributes => Object.entries(attributes)
    .filter(([, value]) => value !== undefined && value !== null && value !== false)
    .map(([name, value]) => `${name}="${escapeAttribute(value)}"`)
    .join(' ');

const renderChildren = children => children
    .map(([tag, attributes, nestedChildren]) => {
        const renderedChildren = Array.isArray(nestedChildren)
            ? renderChildren(nestedChildren)
            : '';

        return `<${tag} ${stringifyAttributes(attributes)}>${renderedChildren}</${tag}>`;
    })
    .join('');

export const demoYoutubeIcon = (options = {}) => {
    const {
        size = 16,
        className = 'demo-icon',
        ariaLabel = null
    } = options;
    const accessibilityAttributes = ariaLabel
        ? {
            role: 'img',
            'aria-label': ariaLabel
        }
        : {
            'aria-hidden': 'true'
        };

    return `<svg ${stringifyAttributes({
        class: className,
        xmlns: 'http://www.w3.org/2000/svg',
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        focusable: 'false',
        ...accessibilityAttributes
    })}><path d="M23.5 6.2a2.9 2.9 0 0 0-2-2C19.7 3.7 12 3.7 12 3.7s-7.7 0-9.5.5a2.9 2.9 0 0 0-2 2A30.1 30.1 0 0 0 0 12a30.1 30.1 0 0 0 .5 5.8 2.9 2.9 0 0 0 2 2c1.8.5 9.5.5 9.5.5s7.7 0 9.5-.5a2.9 2.9 0 0 0 2-2A30.1 30.1 0 0 0 24 12a30.1 30.1 0 0 0-.5-5.8Z" fill="currentColor"/><path d="m9.5 15.6 6.3-3.6-6.3-3.6v7.2Z" fill="#fff"/></svg>`;
};

export const demoIcon = (name, options = {}) => {
    const icon = demoIcons[name];
    const {
        size = 18,
        strokeWidth = 2,
        className = 'demo-icon',
        ariaLabel = null
    } = options;

    if (!icon) return '';

    const accessibilityAttributes = ariaLabel
        ? {
            role: 'img',
            'aria-label': ariaLabel
        }
        : {
            'aria-hidden': 'true'
        };
    const svgAttributes = {
        class: className,
        xmlns: 'http://www.w3.org/2000/svg',
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': strokeWidth,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        focusable: 'false',
        ...accessibilityAttributes
    };

    return `<svg ${stringifyAttributes(svgAttributes)}>${renderChildren(icon)}</svg>`;
};

export const frameworkIcon = name => {
    if (!['javascript', 'react', 'vue', 'angular'].includes(name)) {
        return demoIcon(name, { className: 'demo-card-icon demo-card-icon--framework', size: 34 });
    }

    return `
        <span class="demo-framework-logo demo-framework-logo--${escapeAttribute(name)}" aria-hidden="true">
            <span class="demo-framework-logo__mark" aria-hidden="true">
                ${name === 'javascript' ? '<span class="demo-framework-logo__letters">JS</span>' : ''}
                ${name === 'react' ? '<span class="demo-framework-logo__orbit demo-framework-logo__orbit--one"></span><span class="demo-framework-logo__orbit demo-framework-logo__orbit--two"></span><span class="demo-framework-logo__orbit demo-framework-logo__orbit--three"></span><span class="demo-framework-logo__nucleus"></span>' : ''}
                ${name === 'vue' ? '<span class="demo-framework-logo__vue-back"></span><span class="demo-framework-logo__vue-front"></span>' : ''}
                ${name === 'angular' ? '<span class="demo-framework-logo__shield"><span>A</span></span>' : ''}
            </span>
        </span>
    `;
};
