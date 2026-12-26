/** @import { AMBExportRowRange, AMBExportConfig, AMBExportDownloader, AMBExportIntercept } from '../table-factory.js' */

/**
 * Creates the export and printing methods exposed by the AMB Grid controller.
 *
 * @param {object} context - Required method dependencies.
 * @param {object} context.table - Grid table instance.
 * @returns {object} Export methods for the flat controller API.
 * @private
 * @internal
 */
export const createExportMethods = ({ table }) => ({
    /**
     * Returns grid data as an HTML table string.
     *
     * The range selects rows; omitted or unrecognized ranges use active rows.
     * Visibility, column options, HTML accessors and formatters affect output.
     * Style and output configuration can be supplied; the fourth argument selects
     * the column visibility property. The selected rows can include rows marked CRUD `deleted`; this is not a save payload or pending-change report and does not confirm a backend save or directly change CRUD state.
     * HTML content must be handled safely by the application.
     *
     * @param {AMBExportRowRange} [rowRange] - Row range or lookup callback.
     * @param {boolean} [style] - Include grid styles.
     * @param {AMBExportConfig|false|null} [config] - HTML output configuration.
     * @param {string} [columnVisibilityProperty] - Column export visibility property.
     * @returns {string} Generated HTML table string.
     */
    getHtml(...args) {
        return table.getHtml(...args);
    },

    /**
     * Copies grid data to the system clipboard.
     *
     * The range defaults to the clipboard row-range configuration. Column
     * visibility, clipboard accessors and formatters affect output. Clipboard
     * must be enabled and browser permissions or features can prevent copying.
     * The optional internal flag preserves an existing selection when present.
     * The selected rows can include rows marked CRUD `deleted`; this is not a save payload or pending-change report and does not confirm a backend save or directly change CRUD state. A void return does not confirm copying.
     *
     * @param {AMBExportRowRange} [rowRange] - Row range or lookup callback.
     * @param {boolean} [internal] - Preserve an existing selection for internal copy.
     * @returns {void} No completion result.
     */
    copyToClipboard(...args) {
        return table.copyToClipboard(...args);
    },

    /**
     * Generates and starts a download using a configured downloader.
     *
     * Built-in names are `csv`, `json`, `jsonLines`, `html`, `xlsx`
     * and `pdf`; custom downloader callbacks are also supported. XLSX requires
     * SheetJS and PDF requires jsPDF with AutoTable. Options and column handling
     * vary by format. The row range defaults to the download configuration.
     * The optional intercept callback receives generated data instead of a file;
     * `true` opens a tab. Browser restrictions can block downloads or tabs.
     * The selected rows can include rows marked CRUD `deleted`; this is not a save payload or pending-change report and does not confirm a backend save or directly change CRUD state. A void return does not confirm completion.
     *
     * @param {string|AMBExportDownloader} type - Downloader name or callback.
     * @param {string} [filename] - Download file name.
     * @param {object|null|false} [options] - Downloader options.
     * @param {AMBExportRowRange} [rowRange] - Row range or lookup callback.
     * @param {AMBExportIntercept|true} [intercept] - Intercept data or open a tab.
     * @returns {void} No completion result.
     */
    download(...args) {
        return table.download(...args);
    },

    /**
     * Generates export data and opens it in a new browser tab.
     *
     * The first four arguments are forwarded as downloader, filename, options
     * and row range. Browser popup restrictions can block the tab. Built-in
     * `xlsx` requires SheetJS; `pdf` requires jsPDF with AutoTable.
     * The selected rows can include rows marked CRUD `deleted`; this is not a save payload or pending-change report and does not confirm a backend save or directly change CRUD state. A void return does not confirm completion.
     *
     * @param {string|AMBExportDownloader} type - Downloader name or callback.
     * @param {string} [filename] - File name forwarded to the download routine.
     * @param {object|null|false} [options] - Downloader options.
     * @param {AMBExportRowRange} [rowRange] - Row range or lookup callback.
     * @returns {void} No completion result.
     */
    downloadToTab(...args) {
        return table.downloadToTab(...args);
    },

    /**
     * Starts printing grid data with the selected print configuration.
     *
     * The range defaults to the print row-range configuration. Visibility,
     * column settings, print accessors and formatters affect the output; style
     * and print configuration can be supplied. The browser controls the print
     * dialog. Application-supplied HTML must be handled safely.
     * The selected rows can include rows marked CRUD `deleted`; this is not a save payload or pending-change report and does not confirm a backend save or directly change CRUD state. A void return does not confirm printing.
     *
     * @param {AMBExportRowRange} [rowRange] - Row range or lookup callback.
     * @param {boolean} [style] - Include grid styles.
     * @param {AMBExportConfig|false|null} [config] - Print configuration.
     * @returns {void} No completion result.
     */
    print(...args) {
        return table.print(...args);
    }
});
