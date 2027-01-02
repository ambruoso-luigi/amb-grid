export type SupplierReference = { supplierName: string; supplierCode: string };

export function supplierReference(grid: { getRows(): unknown } | null): SupplierReference {
  const rows = grid?.getRows();
  if (!Array.isArray(rows)) return { supplierName: '', supplierCode: '' };
  const row = rows.find(item => item?.getData?.()?.itemCode === 'ITM-1003');
  const data = row?.getData?.();
  return { supplierName: String(data?.supplierName ?? ''), supplierCode: String(data?.supplierCode ?? '') };
}

export function supplierCopy(text: string, reference: SupplierReference): string {
  return text.replace(/\{(supplierName|supplierCode)\}/g, (_match, key: keyof SupplierReference) => reference[key]);
}
