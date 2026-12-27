const DEFAULT_QUERY = '';

const normalizeQuery = query => {
    if (query === null || query === undefined) {
        return DEFAULT_QUERY;
    }

    return String(query);
};

const defaultCacheKey = ({ query }) => {
    return normalizeQuery(query).trim().toLowerCase();
};

const normalizeResult = result => {
    if (result === null || result === undefined) {
        return [];
    }

    return Array.isArray(result) ? result : [];
};

const normalizeCaseSensitive = options => options.caseSensitive === true;

const normalizeRecordConfiguration = options => {
    const columns = Array.isArray(options.columns) ? options.columns : null;
    const mapToRow = options.mapToRow && typeof options.mapToRow === 'object'
        ? { ...options.mapToRow }
        : null;
    const recordBased = Boolean(columns || mapToRow || options.keyField);

    if (!recordBased) {
        return {
            recordBased: false,
            keyField: null,
            columns: null,
            search: null,
            mapToRow: null
        };
    }

    if (typeof options.keyField !== 'string' || !options.keyField.trim()) {
        throw new Error('Lookup keyField is required for record-based lookups');
    }

    if (columns && !columns.some(column => column && column.field && column.visible === true)) {
        throw new Error('Lookup columns must contain at least one column with visible: true');
    }

    return {
        recordBased: true,
        keyField: options.keyField.trim(),
        columns: columns ? columns.map(column => ({ ...column })) : null,
        search: options.search ? { ...options.search } : null,
        mapToRow
    };
};

/**
 * Normalized parameters passed to a lookup loader.
 *
 * @typedef {object} LookupLoadParams
 * @property {string} query - Normalized lookup query. Missing, null, and undefined queries become an empty string.
 * @property {object} [rowData] - Current grid row data when called by an editor.
 * @property {string} [field] - Current grid field when called by an editor.
 * @property {object} [context] - Per-call context or the configured default context.
 */

/**
 * Load lookup suggestions synchronously or asynchronously.
 *
 * @callback LookupLoader
 * @param {LookupLoadParams} params - Normalized lookup load parameters.
 * @returns {Array.<object|string>|Promise<Array.<object|string>>} Lookup suggestions.
 */

/**
 * Read a previously indexed lookup record by its unconverted key.
 * Record-based loads index records by keyField; matching uses Map key equality.
 * Later loads may replace an indexed record with the same key; clearCache clears the index.
 *
 * @callback LookupGetByKey
 * @param {unknown} key - Key value to look up in the record index.
 * @returns {object|null} Indexed record, or null when the key is not indexed.
 */

/**
 * Create a data source for the specialized lookup editor.
 *
 * Results are cached by query unless disabled. Editor calls pass `query`,
 * `rowData`, `field`, and `context` to the loader.
 *
 * @param {object} [options] - Lookup options.
 * @param {string} [options.valueField] - Field containing the stored code/value.
 * @param {string} [options.labelField] - Field containing the display label.
 * @param {string} [options.keyField] - Required unique technical key for record-based lookups.
 * @param {object[]} [options.columns] - Lookup dialog columns. Record-based lookups require at least one `visible: true` column.
 * @param {object} [options.search] - Lookup search configuration.
 * @param {object} [options.mapToRow] - Mapping from grid row fields to lookup record fields.
 * @param {boolean} [options.caseSensitive=false] - Whether lookup editor matching preserves case. When `false`, matching ignores case but committed values still come from the matched record.
 * @param {object} [options.context] - Default context merged into load params.
 * @param {LookupLoader} [options.load] - Async or sync loader receiving normalized parameters.
 * @param {object} [options.cache] - Cache options.
 * @param {boolean} [options.cache.enabled=true] - Enable in-memory caching.
 * @param {number} [options.cache.ttl] - Cache time to live in milliseconds.
 * @param {Function} [options.cache.key] - Custom cache key function receiving normalized params.
 * @returns {{valueField: string, labelField: string, keyField: string|null, columns: object[]|null, search: object|null, mapToRow: object|null, caseSensitive: boolean, getByKey: LookupGetByKey, load: Function, refresh: Function, clearCache: Function}} Lookup instance.
 */
export function createLookup(options = {}) {
    const cache = new Map();
    const recordIndex = new Map();
    const recordConfiguration = normalizeRecordConfiguration(options);
    const cacheOptions = options.cache || {};
    const cacheEnabled = cacheOptions.enabled !== false;
    const hasTtl = cacheOptions.ttl !== undefined && cacheOptions.ttl !== null;
    const loadFn = typeof options.load === 'function' ? options.load : null;
    const keyFn = typeof cacheOptions.key === 'function' ? cacheOptions.key : defaultCacheKey;

    const createParams = (params = {}) => {
        const query = normalizeQuery(params.query);

        return {
            ...params,
            query,
            context: params.context !== undefined ? params.context : options.context
        };
    };

    const getCacheKey = params => {
        return keyFn(params);
    };

    const isExpired = entry => {
        if (!hasTtl) return false;

        return Date.now() - entry.timestamp > cacheOptions.ttl;
    };

    const indexRecords = data => {
        if (!recordConfiguration.recordBased) return data;

        const batchKeys = new Set();

        data.forEach((record, index) => {
            if (!record || typeof record !== 'object') {
                throw new Error(`Lookup record at index ${index} must be an object`);
            }

            const key = record[recordConfiguration.keyField];

            if (key === null || key === undefined || key === '') {
                throw new Error(
                    `Lookup record at index ${index} is missing keyField "${recordConfiguration.keyField}"`
                );
            }

            if (batchKeys.has(key)) {
                throw new Error(
                    `Lookup keyField "${recordConfiguration.keyField}" must be unique; duplicate value "${key}"`
                );
            }

            batchKeys.add(key);
            recordIndex.set(key, record);
        });

        return data;
    };

    /**
     * Load lookup rows for a query. Without a configured loader, resolves to an empty array.
     *
     * @param {object} [params] - Load params.
     * @param {string} [params.query=''] - User query text.
     * @param {object} [params.rowData] - Current grid row data, when called by an editor.
     * @param {string} [params.field] - Current grid field, when called by an editor.
     * @param {object} [params.context] - Per-call context overriding the default context.
     * @returns {Promise<Array<object|string>>} Lookup suggestions.
     */
    const load = async (params = {}) => {
        const normalizedParams = createParams(params);

        if (!cacheEnabled) {
            return indexRecords(normalizeResult(loadFn ? await loadFn(normalizedParams) : []));
        }

        const key = getCacheKey(normalizedParams);
        const cached = cache.get(key);

        if (cached && !isExpired(cached)) {
            return cached.data;
        }

        if (cached) {
            cache.delete(key);
        }

        const data = indexRecords(normalizeResult(loadFn ? await loadFn(normalizedParams) : []));

        cache.set(key, {
            data,
            timestamp: Date.now()
        });

        return data;
    };

    /**
     * Clear every cached lookup result and the indexed records.
     *
     * @returns {void}
     */
    const clearCache = () => {
        cache.clear();
        recordIndex.clear();
    };

    /**
     * Clear one cached result and load it again.
     *
     * @param {object} [params] - Same parameters accepted by `load`.
     * @returns {Promise<Array<object|string>>} Fresh lookup rows.
     */
    const refresh = async (params = {}) => {
        const normalizedParams = createParams(params);

        cache.delete(getCacheKey(normalizedParams));

        return load(normalizedParams);
    };

    return {
        valueField: options.valueField,
        labelField: options.labelField,
        keyField: recordConfiguration.keyField,
        columns: recordConfiguration.columns,
        search: recordConfiguration.search,
        mapToRow: recordConfiguration.mapToRow,
        caseSensitive: normalizeCaseSensitive(options),
        getByKey(key) {
            return recordIndex.get(key) || null;
        },
        load,
        clearCache,
        refresh
    };
}

/**
 * Alias for {@link createLookup}. Exposed as `AMB.lookup(options)`.
 * Use `AMB.lookup` as the primary public API; `createLookup` is the equivalent
 * named export for advanced or direct module usage.
 *
 * @function lookup
 * @param {object} [options] - Lookup options.
 * @returns {object} Lookup instance.
 */
export const lookup = createLookup;
