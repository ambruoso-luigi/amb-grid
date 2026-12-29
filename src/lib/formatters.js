import { parsers } from './parsers.js';
import { renderImage } from './image-renderer.js';

/**
 * Intl number formatting options with an optional locale or locale preference list.
 * Locale defaults to `it-IT`; currency defaults to `EUR` in the currency formatter.
 * Formatter defaults for style and fraction digits can be overridden by Intl options.
 *
 * @typedef {Intl.NumberFormatOptions & {locale?: Intl.LocalesArgument}} AMBNumberFormatterOptions
 */

/**
 * Metadata for one image.
 * @typedef {object} ImageItem
 * @property {string} src - Relative or HTTP(S) image URL.
 * @property {string} [thumbnail] - Optional thumbnail URL.
 * @property {string} [alt] - Alternative text.
 * @property {string} [caption] - Text caption shown with the image count in the viewer.
 */

/**
 * Value accepted by the image formatter.
 *
 * @typedef {string|ImageItem|ImageItem[]|null|undefined} ImageValue
 */

/**
 * Application content and optional cleanup for a viewer session.
 *
 * @typedef {object} ImageViewerContextResult
 * @property {HTMLElement} element - Application-owned content shown inside the viewer dialog.
 * @property {() => void} [cleanup] - Called once when the viewer session ends.
 */

/**
 * Provides content for an image viewer opening.
 *
 * @callback ImageViewerContext
 * @param {{images: ReadonlyArray<ImageItem>, rowData: Readonly<Record<string, unknown>>, sessionId: number, rowId: string|number, field: string}} context - Normalized images, row data to be treated as read-only by the application (not frozen at runtime), and session and cell identifiers.
 * @returns {ImageViewerContextResult|null} Content for this opening, or null for the ordinary viewer.
 */

/**
 * Options for image thumbnails and the image viewer.
 *
 * @typedef {object} ImageFormatterOptions
 * @property {number} [width=48] - Thumbnail width in pixels.
 * @property {number} [height=68] - Thumbnail height in pixels.
 * @property {'contain'|'cover'} [fit='contain'] - Thumbnail sizing mode.
 * @property {boolean} [preview=true] - Show the first image on pointer hover or keyboard focus.
 * @property {boolean} [viewer=true] - Enable opening a single image or gallery from its cell.
 * @property {'doubleClick'|'singleClick'} [openOn='doubleClick'] - Open the viewer from a double click/tap on the cell, or immediately from a single click/tap. Enter and Space work in either mode.
 * @property {'it'|'en'} [locale='it'] - Language for library image messages; unsupported values throw TypeError. Application alt text and captions are unchanged. Create a new formatter and update the column to change it.
 * @property {ImageViewerContext} [viewerContext] - Optional application content placed in the contextual panel once per viewer opening; the application owns its content and cleanup. Ignored when viewer is false. Return null to use the ordinary viewer; initialization errors are logged and use the ordinary viewer.
 * @property {string} [viewerClass] - Space-separated ASCII CSS class names, each starting with a letter, underscore or a hyphen followed by either; remaining characters may be letters, digits, underscores or hyphens. Applied to the session viewer container; enables the --amb-image-viewer-controls-height CSS variable. The documented AMB classes are public customization hooks.
 */

const normalizeImageOptions = options => {
    if (!options || typeof options !== 'object' || Array.isArray(options)) {
        throw new TypeError('Image formatter options must be an object');
    }

    const normalized = { width: 48, height: 68, fit: 'contain', preview: true, viewer: true, openOn: 'doubleClick', locale: 'it', ...options };
    for (const key of Object.keys(options)) {
        if (!['width', 'height', 'fit', 'preview', 'viewer', 'openOn', 'viewerContext', 'viewerClass', 'locale'].includes(key)) {
            throw new TypeError(`Unknown image formatter option: ${key}`);
        }
    }
    if (!Number.isFinite(normalized.width) || normalized.width <= 0
        || !Number.isFinite(normalized.height) || normalized.height <= 0) {
        throw new TypeError('Image width and height must be positive finite numbers');
    }
    if (normalized.fit !== 'contain' && normalized.fit !== 'cover') {
        throw new TypeError('Image fit must be contain or cover');
    }
    if (typeof normalized.preview !== 'boolean' || typeof normalized.viewer !== 'boolean') {
        throw new TypeError('Image preview and viewer must be booleans');
    }
    if (!['doubleClick', 'singleClick'].includes(normalized.openOn)) {
        throw new TypeError('Image openOn must be doubleClick or singleClick');
    }
    if (!['it', 'en'].includes(normalized.locale)) {
        throw new TypeError('Image locale must be it or en');
    }
    if (normalized.viewerContext !== undefined && typeof normalized.viewerContext !== 'function') {
        throw new TypeError('Image viewerContext must be a function');
    }
    if (normalized.viewerClass !== undefined) {
        const value = typeof normalized.viewerClass === 'string'
            ? normalized.viewerClass.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, '') : '';
        if (!value || !value.split(/[\t\n\f\r ]+/).every(name => /^-?[A-Za-z_][A-Za-z0-9_-]*$/.test(name))) {
            throw new TypeError('Image viewerClass must contain valid ASCII CSS class names');
        }
        normalized.viewerClass = value.split(/[\t\n\f\r ]+/).join(' ');
    }

    return normalized;
};

const isEmptyValue = value => {
    return value === null
        || value === undefined
        || value === '';
};

const getCellValue = cell => {
    return cell.getValue();
};

const stringifyValue = value => {
    if (value === null || value === undefined) return '';

    return String(value);
};

/**
 * Escape text for safe insertion into formatter HTML output.
 *
 * @param {*} value - Value to stringify and escape.
 * @returns {string} HTML-escaped text.
 * @private
 * @internal
 */
export const escapeHtmlText = value => {
    return stringifyValue(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
};

/**
 * Formatter functions for AMB Grid columns, compatible with the internal table engine.
 *
 * @namespace formatters
 */
export const formatters = {
    /**
     * Render a cell's first valid image as a thumbnail, with a count for additional images.
     * Accept a URL string, an image object, or an array of image objects; empty or invalid
     * values show a placeholder. Preview opens on hover or focus. With the viewer enabled,
     * one click selects the cell and a double click opens the image or gallery by default;
     * Enter and Space open it from the active cell. Set `openOn: 'singleClick'` for immediate opening.
     * Optional viewer context is placed in the viewer dialog with internal scrolling as needed.
     * The supplied cleanup runs once when its viewer session ends. Resizing the viewer or changing
     * the context dimensions can restore the image to its fitted size.
     *
     * @param {ImageFormatterOptions} [options={}] - Image presentation options.
     * @returns {(cell: {getValue: () => ImageValue}) => HTMLElement} Image cell formatter.
     */
    image(options = {}) {
        const normalizedOptions = normalizeImageOptions(options);
        const formatter = cell => renderImage(cell.getValue(), normalizedOptions, cell);
        formatter._ambFormatterType = 'image';
        return formatter;
    },

    /**
     * Plain text formatter.
     *
     * @returns {Function} Grid formatter returning an empty string for nullish values.
     */
    text() {
        return cell => {
            return escapeHtmlText(getCellValue(cell));
        };
    },

    /**
     * Uppercase text formatter.
     *
     * @returns {Function} Grid formatter function compatible with the internal table engine.
     */
    uppercase() {
        return cell => {
            return escapeHtmlText(stringifyValue(getCellValue(cell)).toUpperCase());
        };
    },

    /**
     * Lowercase text formatter.
     *
     * @returns {Function} Grid formatter function compatible with the internal table engine.
     */
    lowercase() {
        return cell => {
            return escapeHtmlText(stringifyValue(getCellValue(cell)).toLowerCase());
        };
    },

    /**
     * Fixed-decimal numeric formatter.
     * The supplied Intl options override the default fraction digits; locale defaults to `it-IT`.
     *
     * @param {number} [decimals=2] - Minimum and maximum fraction digits.
     * @param {AMBNumberFormatterOptions} [options] - Locale and Intl number format options.
     * @returns {Function} Grid formatter function compatible with the internal table engine.
     */
    decimal(decimals = 2, options = {}) {
        const formatter = cell => {
            const value = getCellValue(cell);

            if (isEmptyValue(value)) return '';

            const numberValue = Number(value);

            if (!Number.isFinite(numberValue)) {
                return escapeHtmlText(value);
            }

            const { locale = 'it-IT', ...formatOptions } = options;

            return numberValue.toLocaleString(locale, {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
                ...formatOptions
            });
        };

        formatter._ambFormatterType = 'decimal';

        return formatter;
    },

    /**
     * Integer numeric formatter.
     * Uses the decimal formatter with zero default fraction digits; Intl options can override them.
     *
     * @param {AMBNumberFormatterOptions} [options] - Locale and Intl number format options.
     * @returns {Function} Grid formatter function compatible with the internal table engine.
     */
    integer(options = {}) {
        const formatter = formatters.decimal(0, options);

        formatter._ambFormatterType = 'integer';

        return formatter;
    },

    /**
     * Currency formatter.
     * Defaults to `it-IT` and `EUR`; Intl options can override the default currency style.
     *
     * @param {AMBNumberFormatterOptions} [options] - Locale, currency code, and Intl options.
     * @returns {Function} Grid formatter function compatible with the internal table engine.
     */
    currency(options = {}) {
        const formatter = cell => {
            const value = getCellValue(cell);

            if (isEmptyValue(value)) return '';

            const numberValue = Number(value);

            if (!Number.isFinite(numberValue)) {
                return escapeHtmlText(value);
            }

            const {
                locale = 'it-IT',
                currency = 'EUR',
                ...formatOptions
            } = options;

            return numberValue.toLocaleString(locale, {
                style: 'currency',
                currency,
                ...formatOptions
            });
        };

        formatter._ambFormatterType = 'currency';

        return formatter;
    },

    /**
     * Date formatter using AMB date parsers.
     *
     * @param {'dd/mm/yyyy'|'dd-mm-yyyy'|'dd.mm.yyyy'|'mm/dd/yyyy'|'mm-dd-yyyy'|'yyyy-mm-dd'|'yyyy/mm/dd'|'yyyymmdd'|'it'|'iso'|'legacy'} [format='dd/mm/yyyy'] - Display format.
     * @param {object} [options] - Parser format overrides.
     * @param {string|Date} [options.inputFormat] - Source date format.
     * @param {string} [options.outputFormat] - Display date format.
     * @returns {Function} Grid formatter function compatible with the internal table engine.
     */
    date(format = 'dd/mm/yyyy', options = {}) {
        const formatter = cell => {
            const value = getCellValue(cell);

            if (isEmptyValue(value)) return '';

            const parsedValue = parsers.date({
                inputFormat: options.inputFormat || format,
                outputFormat: options.outputFormat || format
            }).parse(value);

            if (parsedValue === null) {
                return escapeHtmlText(value);
            }

            return parsedValue;
        };

        formatter._ambFormatterType = 'date';

        return formatter;
    },

    /**
     * Percentage formatter using Intl.NumberFormat percent semantics.
     * The supplied Intl options override the default percent style and fraction digits.
     *
     * @param {number} [decimals=2] - Minimum and maximum fraction digits.
     * @param {AMBNumberFormatterOptions} [options] - Locale and Intl options.
     * @returns {Function} Grid formatter function compatible with the internal table engine.
     */
    percent(decimals = 2, options = {}) {
        const formatter = cell => {
            const value = getCellValue(cell);

            if (isEmptyValue(value)) return '';

            const numberValue = Number(value);

            if (!Number.isFinite(numberValue)) {
                return escapeHtmlText(value);
            }

            const { locale = 'it-IT', ...formatOptions } = options;

            return numberValue.toLocaleString(locale, {
                style: 'percent',
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
                ...formatOptions
            });
        };

        formatter._ambFormatterType = 'percent';

        return formatter;
    },

    /**
     * Percentage formatter for values stored as ratios with fixed decimal precision.
     *
     * The maximum displayed percentage precision is derived from the stored
     * ratio precision: `max(0, ratioDecimalDigits - 2)`. Trailing fractional
     * zeros are hidden by default. Supplied Intl options override these defaults.
     *
     * @param {number} [ratioDecimalDigits=2] - Maximum decimal digits stored in the ratio.
     * @param {AMBNumberFormatterOptions} [options] - Locale and Intl options.
     * @returns {Function} Grid formatter function compatible with the internal table engine.
     * @example
     * formatter: AMB.formatters.percentFromRatio(3)
     */
    percentFromRatio(ratioDecimalDigits = 2, options = {}) {
        const normalizedRatioDigits = Number.isFinite(Number(ratioDecimalDigits))
            ? Math.max(0, Math.trunc(Number(ratioDecimalDigits)))
            : 2;
        const displayDecimalDigits = Math.max(0, normalizedRatioDigits - 2);

        const formatter = formatters.percent(displayDecimalDigits, {
            minimumFractionDigits: 0,
            ...options
        });

        formatter._ambFormatterType = 'percentFromRatio';

        return formatter;
    },

    /**
     * Formatter for AMB Grid calculation cells with safe textual markup.
     *
     * @param {object} [options] - Calculation presentation options.
     * @param {*} [options.label=''] - Optional text displayed before the value.
     * @param {*} [options.className=''] - Optional application CSS classes for the content wrapper.
     * @param {Function} [options.formatValue] - Optional function receiving the raw calculation value and returning display text.
     * @returns {Function} AMB Grid formatter for use with `topCalcFormatter` and `bottomCalcFormatter`.
     * @example
     * topCalc: 'avg',
     * topCalcFormatter: AMB.formatters.calculation({
     *     label: 'AVG:',
     *     className: 'my-average',
     *     formatValue: value => Number(value).toFixed(2)
     * })
     */
    calculation(options = {}) {
        const {
            label = '',
            className = '',
            formatValue
        } = options;
        const labelText = stringifyValue(label);
        const normalizedClassName = stringifyValue(className).trim().replace(/\s+/g, ' ');
        const contentClassName = normalizedClassName
            ? `amb-calc-content ${normalizedClassName}`
            : 'amb-calc-content';

        const formatter = cell => {
            const rawValue = getCellValue(cell);
            const displayValue = typeof formatValue === 'function'
                ? formatValue(rawValue)
                : rawValue;
            const labelMarkup = labelText
                ? `<span class="amb-calc-label">${escapeHtmlText(labelText)}</span>`
                : '';

            return `<span class="${escapeHtmlText(contentClassName)}">${labelMarkup}<span class="amb-calc-value">${escapeHtmlText(displayValue)}</span></span>`;
        };

        formatter._ambFormatterType = 'calculation';

        return formatter;
    },

    /**
     * Placeholder formatter for empty values.
     *
     * @param {string} [placeholder='-'] - Text used for null, undefined, or empty string.
     * @returns {Function} Grid formatter function compatible with the internal table engine.
     */
    emptyPlaceholder(placeholder = '-') {
        return cell => {
            const value = getCellValue(cell);

            if (isEmptyValue(value)) return escapeHtmlText(placeholder);

            return escapeHtmlText(value);
        };
    },

    /**
     * Checkbox-style formatter for boolean-like values.
     * The built-in formatter automatically marks the symbol with
     * `data-amb-checkbox-toggle`. Custom formatters need this marker for mouse
     * toggling in `checkbox` mode, but not in `cell` mode. The marker does not
     * make a readonly column editable.
     *
     * @param {object} [options] - Checkbox display options.
     * @param {*} [options.checkedValue=true] - Stored value treated as checked.
     * @param {*} [options.uncheckedValue=false] - Stored value treated as unchecked.
     * @param {string} [options.checkedLabel] - Optional label for checked values.
     * @param {string} [options.uncheckedLabel] - Optional label for unchecked values.
     * @param {string} [options.checkedSymbol='☑'] - Symbol for checked values.
     * @param {string} [options.uncheckedSymbol='☐'] - Symbol for unchecked values.
     * @returns {Function} Grid formatter function compatible with the internal table engine.
     */
    checkbox(options = {}) {
        const hasCheckedLabel = Object.prototype.hasOwnProperty.call(options, 'checkedLabel');
        const hasUncheckedLabel = Object.prototype.hasOwnProperty.call(options, 'uncheckedLabel');
        const normalizedOptions = {
            checkedValue: true,
            uncheckedValue: false,
            checkedLabel: '',
            uncheckedLabel: '',
            checkedSymbol: '☑',
            uncheckedSymbol: '☐',
            ...options
        };

        return cell => {
            const value = getCellValue(cell);
            const checked = value === normalizedOptions.checkedValue;
            const symbol = checked
                ? normalizedOptions.checkedSymbol
                : normalizedOptions.uncheckedSymbol;
            const label = checked
                ? normalizedOptions.checkedLabel
                : normalizedOptions.uncheckedLabel;
            const hasLabel = checked ? hasCheckedLabel : hasUncheckedLabel;

            const markup = `<span data-amb-checkbox-toggle>${escapeHtmlText(symbol)}</span>`;
            if (!hasLabel) return markup;

            return `${markup} ${escapeHtmlText(label)}`;
        };
    },

    /**
     * Short preview formatter for long text cells.
     *
     * @param {object} [options] - Preview options.
     * @param {number} [options.maxLength=40] - Maximum preview length before truncation.
     * @param {string} [options.ellipsis='...'] - Text appended after truncated previews.
     * @returns {Function} Grid formatter function compatible with the internal table engine.
     */
    largeTextPreview(options = {}) {
        const normalizedOptions = {
            maxLength: 40,
            ellipsis: '...',
            ...options
        };

        return cell => {
            const value = getCellValue(cell);
            const cellElement = cell.getElement && cell.getElement();

            if (cellElement) {
                cellElement.dataset.largeTextField = cell.getField();
            }

            if (isEmptyValue(value)) return '';

            const text = stringifyValue(value).replace(/\s+/g, ' ').trim();

            if (text === '') return '';
            if (text.length <= normalizedOptions.maxLength) return escapeHtmlText(text);

            return escapeHtmlText(`${text.slice(0, normalizedOptions.maxLength)}${normalizedOptions.ellipsis}`);
        };
    }
};
