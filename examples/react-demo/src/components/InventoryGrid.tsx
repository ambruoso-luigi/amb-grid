import { useEffect, useRef } from 'react';
import { AMB } from '../lib/amb-grid';
import type { Supplier } from '../data/inventory';
import type { CommittedEdit, InventoryTutorialEvents } from '../react-inventory-tutorial';

export type InventoryGridController = ReturnType<typeof AMB.table>;

type InventoryGridProps = {
  language: 'it' | 'en';
  request?: typeof fetch;
  tutorialEvents?: InventoryTutorialEvents;
  onConfirmDelete: (itemCode: string) => Promise<boolean>;
  onReady: (grid: InventoryGridController | null) => void;
  onStateChange: (grid: InventoryGridController) => void;
};

type GridCell = {
  getField: () => string;
  getElement: () => HTMLElement;
  getValue: () => unknown;
  getRow: () => {
    getCell: (field: string) => GridCell | false;
    getData: () => Record<string, unknown>;
  };
};

const isGridCell = (value: unknown): value is GridCell => {
  if (!value || typeof value !== 'object') return false;

  return ['getField', 'getElement', 'getValue', 'getRow'].every((method) => typeof Reflect.get(value, method) === 'function');
};

const money = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: true });
const numberValue = (value: unknown) => typeof value === 'number' ? value : Number(value) || 0;
const inventoryValue = (data: Record<string, unknown>) => numberValue(data.stockQuantity) * numberValue(data.unitPrice);

const stockFormatter = (cell: GridCell) => {
  const value = Math.max(0, numberValue(cell.getValue()));
  const percentage = Math.min(100, value / 1.5);
  const level = value < 15 ? 'critical' : value < 35 ? 'low' : value < 70 ? 'medium' : value < 100 ? 'good' : 'high';
  return `<div class="inventory-stock" data-level="${level}"><div class="inventory-stock__top"><strong>${value}</strong><span>stock</span></div><span class="inventory-stock__track"><i style="width:${percentage}%"></i></span></div>`;
};

const inspectionCheckboxFormatter = (cell: GridCell) => {
  const checked = Boolean(cell.getValue());

  return `<span class="inventory-checkbox-visual" data-checked="${checked ? 'true' : 'false'}" data-amb-checkbox-toggle aria-hidden="true"></span>`;
};

const statusFormatter = (cell: GridCell) => {
  const status = String(cell.getValue() ?? '');
  const icons: Record<string, string> = {
    ACTIVE: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 8.25 2.35 2.35L12.25 4.7"/></svg>',
    REVIEW: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 4.1v4.3M8 11.5h.01"/><path d="M7.05 2.8 2.2 11.2a1.1 1.1 0 0 0 .95 1.65h9.7a1.1 1.1 0 0 0 .95-1.65L8.95 2.8a1.1 1.1 0 0 0-1.9 0Z"/></svg>',
    HOLD: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.25 4.25v7.5M10.75 4.25v7.5"/></svg>',
  };
  return `<span class="inventory-status" data-status="${status.toLowerCase()}"><i class="inventory-status__icon">${icons[status] ?? ''}</i><span>${status}</span></span>`;
};

const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>'"]/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  "'": '&#39;',
  '"': '&quot;',
})[character] ?? character);

const supplierFormatter = (cell: GridCell) => {
  const { supplierCity, supplierCode, supplierName } = cell.getRow().getData();

  return `<span class="inventory-supplier"><strong>${escapeHtml(supplierName)}</strong><small>${escapeHtml(supplierCode)} · ${escapeHtml(supplierCity)}</small></span>`;
};

const inventoryValueFormatter = (cell: GridCell) => money.format(inventoryValue(cell.getRow().getData()));
const sumNumbers = (values: unknown[]) => values.reduce<number>((total, value) => total + numberValue(value), 0);
const sumInventoryValue = (_values: unknown[], rows: Record<string, unknown>[]) => rows.reduce((total, row) => total + inventoryValue(row), 0);
const countInspections = (values: unknown[]) => values.filter(Boolean).length;
const summaryLabelFormatter = (cell: GridCell) => `<span class="inventory-summary-label"><span aria-hidden="true">Σ</span><strong>${cell.getValue()}</strong></span>`;
const calculationFormatters = {
  it: {
    stock: AMB.formatters.calculation({ label: 'TOTALE SCORTE', className: 'inventory-calculation' }),
    value: AMB.formatters.calculation({ label: 'VALORE TOTALE', className: 'inventory-calculation', formatValue: (value: unknown) => money.format(numberValue(value)) }),
    inspection: AMB.formatters.calculation({ label: 'ISPEZIONI', className: 'inventory-calculation' }),
  },
  en: {
    stock: AMB.formatters.calculation({ label: 'TOTAL STOCK', className: 'inventory-calculation' }),
    value: AMB.formatters.calculation({ label: 'TOTAL VALUE', className: 'inventory-calculation', formatValue: (value: unknown) => money.format(numberValue(value)) }),
    inspection: AMB.formatters.calculation({ label: 'INSPECTIONS', className: 'inventory-calculation' }),
  },
};

const createSupplierLookup = (request: typeof fetch) => AMB.lookup({
  keyField: 'id',
  valueField: 'code',
  labelField: 'description',
  columns: [
    { field: 'code', title: 'Code', visible: true, width: 92 },
    { field: 'name', title: 'Supplier', visible: true, width: 200 },
    { field: 'city', title: 'City', visible: true, width: 120 },
    { field: 'category', title: 'Category', visible: true, width: 170 },
  ],
  search: {
    fields: ['code', 'name', 'city'],
  },
  mapToRow: {
    supplierCode: 'code',
    supplierName: 'name',
    supplierCity: 'city',
  },
  load: async ({ query }) => {
    const response = await request(`/api/suppliers?query=${encodeURIComponent(query)}`);
    if (!response.ok) throw new Error(`GET /api/suppliers failed with ${response.status}`);

    const body = await response.json() as { suppliers: Supplier[] };
    return body.suppliers;
  },
});

export function InventoryGrid({ language, request = fetch, tutorialEvents, onConfirmDelete, onReady, onStateChange }: InventoryGridProps) {
  const gridElementRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<InventoryGridController | null>(null);
  const languageRef = useRef(language);
  const tutorialRef = useRef(tutorialEvents);
  tutorialRef.current = tutorialEvents;

  useEffect(() => {
    languageRef.current = language;
    gridRef.current?.recalc();
  }, [language]);

  useEffect(() => {
    if (!gridElementRef.current) return;

    const supplierDialog = new AMB.LookupDialog();
    let editing: CommittedEdit | null = null;
    let dialogIntent: CommittedEdit | null = null;
    let intentGrid: InventoryGridController | null = null;
    const gridElement = gridElementRef.current;
    const captureDialogIntent = (source: EventTarget | null) => {
      if (!(source instanceof Element)) return;
      const target = source.closest('.tabulator-cell');
      if (target?.getAttribute('tabulator-field') !== 'supplierCode') return;
      const row = (intentGrid?.getRows() as Array<{ getElement: () => HTMLElement; getData: () => Record<string, unknown> }> | undefined)?.find((row: { getElement: () => HTMLElement }) => row.getElement().contains(target));
      if (!row) return;
      const data = row.getData();
      dialogIntent = { ticket: tutorialRef.current?.capture() ?? null, code: String(data.itemCode), field: 'supplierCode', before: data.supplierCode, after: null, supplierName: String(data.supplierName ?? ''), supplierCode: String(data.supplierCode ?? '') };
      if (editing?.code === dialogIntent.code && editing.field === 'supplierCode') editing.ticket = dialogIntent.ticket;
    };
    const onF2 = (event: KeyboardEvent) => {
      if (!(event.target instanceof Element)) return;
      const target = event.target.closest('.tabulator-cell');
      if (target?.getAttribute('tabulator-field') !== 'supplierCode') return;
      if (event.key === 'Enter' || event.key === 'Escape') {
        requestAnimationFrame(() => { if (intentGrid) onStateChange(intentGrid); });
      }
      if (event.key !== 'F2') return;
      captureDialogIntent(event.target);
    };
    const onLookupButton = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('.amb-lookup-editor__button')) captureDialogIntent(event.target);
    };
    gridElement.addEventListener('keydown', onF2, true);
    gridElement.addEventListener('click', onLookupButton, true);
    const originalOpen = supplierDialog.open.bind(supplierDialog);
    const originalClose = supplierDialog.close.bind(supplierDialog);
    const originalDestroy = supplierDialog.destroy.bind(supplierDialog);
    let dismissContext: (() => void) | null = null;
    supplierDialog.close = value => { dismissContext?.(); dismissContext = null; originalClose(value); };
    supplierDialog.destroy = () => { dismissContext?.(); dismissContext = null; originalDestroy(); };
    supplierDialog.open = options => {
      let operation = dialogIntent ?? (editing?.field === 'supplierCode' ? { ...editing, ticket: tutorialRef.current?.capture() ?? null } : null);
      dialogIntent = null;
      if (operation) {
        const row = (intentGrid?.getRows() as Array<{ getData: () => Record<string, unknown> }> | undefined)?.find(item => String(item.getData().itemCode) === operation!.code);
        const data = row?.getData();
        if (data) operation = { ...operation, before: data.supplierCode, supplierName: String(data.supplierName ?? ''), supplierCode: String(data.supplierCode ?? '') };
      }
      const result = originalOpen(options);
      const element = supplierDialog.overlay as HTMLElement | null;
      const search = element?.querySelector<HTMLInputElement>('.amb-lookup-dialog__search');
      const emit = (type: 'open' | 'search' | 'selection' | 'close' | 'dismiss', selected?: object | null) => {
        if (!operation) return;
        tutorialRef.current?.lookup({ type, ticket: operation.ticket, code: operation.code, field: operation.field, before: operation.before, supplierName: operation.supplierName, supplierCode: operation.supplierCode, element, dialog: { search: search ?? null }, selected: selected as Record<string, unknown> | null, query: search?.value });
      };
      emit('open');
      const dismiss = () => emit('dismiss');
      dismissContext = dismiss;
      const onSearch = () => emit('search');
      search?.addEventListener('input', onSearch);
      return result.then(selected => { emit('selection', selected); return selected; }).finally(() => { if (dismissContext === dismiss) dismissContext = null; search?.removeEventListener('input', onSearch); emit('close'); });
    };
    const supplierLookup = createSupplierLookup(request);
    const tableOptions = {
      selector: gridElementRef.current,
      data: [],
      layout: 'fitDataStretch',
      toolbar: false,
      rowActionColumn: { enabled: true, width: 52, confirmDeleteMessage: 'Confirm delete', confirmProvider: ({ row }: { row: { getData: () => { itemCode?: string } } }) => onConfirmDelete(row.getData().itemCode ?? '') },
      columns: [
        { title: 'Item code', field: 'itemCode', minWidth: 118, editor: AMB.editors.text({ uppercase: true, trim: true }), required: true, validation: { pattern: { regex: /^ITM-[A-Z0-9]{4}$/, message: 'Use ITM-1001 format' }, unique: { caseSensitive: false, message: 'Item code must be unique' } } },
        { title: 'Product name', field: 'productName', minWidth: 210, editor: AMB.editors.text({ trim: true }), bottomCalc: () => languageRef.current === 'it' ? 'Totali correnti' : 'Current totals', bottomCalcFormatter: summaryLabelFormatter, required: true, validation: { minLength: { value: 3, message: 'Enter at least 3 characters' } } },
        { title: 'Supplier', field: 'supplierCode', minWidth: 210, formatter: supplierFormatter, editor: AMB.editors.lookup(supplierLookup, { allowEmpty: false, dialog: supplierDialog, dialogTitle: 'Search supplier', searchPlaceholder: 'Search supplier...', invalidMessage: 'Unknown supplier code', autoComplete: true, autoCompleteMinChars: 1, autoCompleteOnTab: true, showDescription: true, dialogOptions: { closeOnBackdropClick: false, destroyOnClose: true } }), required: true },
        { title: 'Stock quantity', field: 'stockQuantity', minWidth: 142, editor: AMB.editors.integer({ allowEmpty: false }), formatter: stockFormatter, bottomCalc: sumNumbers, bottomCalcFormatter: (cell: GridCell) => calculationFormatters[languageRef.current].stock(cell), required: true, validation: { integer: true, min: { value: 0, message: 'Cannot be negative' } } },
        { title: 'Unit price', field: 'unitPrice', minWidth: 118, editor: AMB.editors.decimal({ integerDigits: 7, decimalDigits: 2, allowEmpty: false }), formatter: AMB.formatters.currency(), required: true, validation: { decimal: { integerDigits: 7, decimalDigits: 2, allowNegative: false, message: 'Enter a valid price' } } },
        { title: 'Inventory value', field: 'inventoryValue', minWidth: 142, editable: false, formatter: inventoryValueFormatter, bottomCalc: sumInventoryValue, bottomCalcFormatter: (cell: GridCell) => calculationFormatters[languageRef.current].value(cell) },
        { title: 'Status', field: 'status', minWidth: 112, editor: AMB.editors.select({ options: [{ value: 'ACTIVE', label: 'Active' }, { value: 'REVIEW', label: 'Review' }, { value: 'HOLD', label: 'On hold' }], allowEmpty: false }), formatter: statusFormatter, required: true },
        { title: 'Requires inspection', field: 'requiresInspection', minWidth: 150, hozAlign: 'center', formatter: inspectionCheckboxFormatter, editor: AMB.editors.checkbox(), bottomCalc: countInspections, bottomCalcFormatter: (cell: GridCell) => calculationFormatters[languageRef.current].inspection(cell) },
        { title: 'Last check date', field: 'lastCheckDate', minWidth: 132, editor: AMB.editors.date({ format: 'yyyy-mm-dd', allowEmpty: false, picker: true }), formatter: AMB.formatters.date('yyyy-mm-dd'), required: true, validation: { date: { format: 'yyyy-mm-dd', allowEmpty: false, message: 'Enter a valid date' } } },
        { title: 'Notes', field: 'notes', minWidth: 210, formatter: AMB.formatters.largeTextPreview({ maxLength: 42 }), editor: AMB.editors.largeText({ title: 'Edit inventory notes', rows: 8 }) },
      ],
    } satisfies Parameters<typeof AMB.table>[0];
    const grid = AMB.table(tableOptions);
    intentGrid = grid;
    let isActive = true;
    let initialHeightCaptured = false;
    const captureInitialHeight = (data: unknown) => {
      if (initialHeightCaptured || !Array.isArray(data) || data.length === 0) return;
      queueMicrotask(() => {
        if (!isActive || initialHeightCaptured || !gridElementRef.current) return;
        const height = Math.ceil(gridElementRef.current.getBoundingClientRect().height);
        if (height <= 0) return;
        initialHeightCaptured = true;
        grid.setMaxHeight(height);
      });
    };
    const refresh = () => queueMicrotask(() => {
      if (isActive) onStateChange(grid);
    });
    const refreshEditedRow = (...args: unknown[]) => {
      const cell = args[0];
      if (!isGridCell(cell)) return;
      const operation = editing && editing.code === String(cell.getRow().getData().itemCode) && editing.field === cell.getField()
        ? { ...editing, after: cell.getValue() } : null;

      requestAnimationFrame(() => {
        if (!isActive) return;
        if (cell.getField() === 'stockQuantity' || cell.getField() === 'unitPrice') {
          const valueCell = cell.getRow().getCell('inventoryValue');
          if (valueCell) valueCell.getElement().textContent = inventoryValueFormatter(valueCell);
        }
        if (operation) tutorialRef.current?.committed(operation);
        onStateChange(grid);
      });
    };
    const onEditing = (...args: unknown[]) => {
      const cell = args[0];
      if (!isGridCell(cell)) return;
      const code = String(cell.getRow().getData().itemCode);
      const rowData = cell.getRow().getData();
      editing = { ticket: dialogIntent?.code === code && cell.getField() === 'supplierCode' ? dialogIntent.ticket : tutorialRef.current?.capture() ?? null, code, field: cell.getField(), before: cell.getValue(), after: null, supplierName: String(rowData.supplierName ?? ''), supplierCode: String(rowData.supplierCode ?? '') };
      tutorialRef.current?.editing(editing);
    };
    const onCancelled = () => { editing = null; refresh(); };
    const engineEvents = ['rowAdded', 'rowDeleted', 'dataChanged', 'dataFiltered', 'renderComplete'];
    const crudEvents = ['row-state-changed', 'cell-error', 'cell-error-cleared', 'row-error', 'row-error-cleared', 'row-saved'];
    const removeCrudListeners = crudEvents.map((eventName) => grid.onCrud(eventName, refresh));
    engineEvents.forEach((eventName) => grid.on(eventName, refresh));
    grid.on('cellEdited', refreshEditedRow);
    grid.on('cellEditing', onEditing);
    grid.on('cellEditCancelled', onCancelled);
    grid.on('dataProcessed', captureInitialHeight);

    const handleTableBuilt = () => {
      if (!isActive) return;
      gridRef.current = grid;
      onReady(grid);
      refresh();
    };
    grid.on('tableBuilt', handleTableBuilt);

    return () => {
      isActive = false;
      engineEvents.forEach((eventName) => grid.off(eventName, refresh));
      grid.off('cellEdited', refreshEditedRow);
      grid.off('cellEditing', onEditing);
      grid.off('cellEditCancelled', onCancelled);
      gridElement.removeEventListener('keydown', onF2, true);
      gridElement.removeEventListener('click', onLookupButton, true);
      intentGrid = null;
      grid.off('dataProcessed', captureInitialHeight);
      grid.off('tableBuilt', handleTableBuilt);
      removeCrudListeners.forEach((removeListener) => removeListener());
      grid.destroy();
      supplierDialog.destroy();
      gridRef.current = null;
      onReady(null);
    };
  }, [onConfirmDelete, onReady, onStateChange, request]);

  return <div className="react-demo-grid" ref={gridElementRef} />;
}
