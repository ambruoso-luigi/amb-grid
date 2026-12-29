const text = (locale, it, en) => locale === 'it' ? it : en;

// Each call creates fresh data and configuration for one component instance.
export function createExampleOptions(name, AMB, locale) {
  const people = () => [{ id: 1, name: 'Ada Lovelace' }, { id: 2, name: 'Grace Hopper' }];
  const nameColumn = () => ({ title: text(locale, 'Nome', 'Name'), field: 'name', editor: AMB.editors.text() });
  const common = { layout: 'fitColumns', toolbar: { enabled: false } };
  switch (name) {
    case 'quick-start':
      return { data: people().map((row, i) => ({ ...row, active: i === 0 })), columns: [
        { title: 'ID', field: 'id' }, nameColumn(),
        { title: text(locale, 'Attivo', 'Active'), field: 'active', editor: AMB.editors.checkbox(), formatter: AMB.formatters.checkbox() }
      ] };
    case 'crud':
      return { ...common, data: people(), columns: [{ title: 'ID', field: 'id' }, nameColumn()] };
    case 'validation':
      return { ...common, data: people().map((row, i) => ({ ...row, email: i ? 'grace@example.com' : 'ada@example.com' })), columns: [
        nameColumn(),
        { title: 'Email', field: 'email', editor: AMB.editors.text(),
          validator: AMB.validators.email(text(locale, 'Indirizzo email non valido', 'Invalid email address')),
          required: true, requiredMessage: text(locale, 'Email obbligatoria', 'Email is required') }
      ] };
    case 'calculations':
      return { ...common, data: [{ id: 1, item: 'A', quantity: 3 }, { id: 2, item: 'B', quantity: 5 }], columns: [
        { title: text(locale, 'Articolo', 'Item'), field: 'item' },
        { title: text(locale, 'Quantit\u00e0', 'Quantity'), field: 'quantity', editor: AMB.editors.integer({ allowEmpty: false }), topCalc: 'sum',
          topCalcFormatter: AMB.formatters.calculation({ label: text(locale, 'TOTALE:', 'TOTAL:') }) }
      ] };
    default: throw new Error('Example unavailable');
  }
}
