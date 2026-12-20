import { AMB } from '../../dist-lib/index.js';

AMB.formatters.decimal();
AMB.formatters.integer();
AMB.formatters.currency();
AMB.formatters.percent();
AMB.formatters.percentFromRatio();
AMB.formatters.decimal(2, { locale: ['it-IT', 'en-US'], useGrouping: false });
AMB.formatters.integer({ locale: new Intl.Locale('en-US'), maximumFractionDigits: 2 });
AMB.formatters.currency({ locale: 'en-US', currency: 'USD', currencyDisplay: 'name' });
AMB.formatters.percent(2, { locale: ['en-US'] as const, style: 'decimal', minimumFractionDigits: 1 });
AMB.formatters.percentFromRatio(3, { useGrouping: true, maximumFractionDigits: 2 });
// @ts-expect-error Locale must be an Intl locale argument.
AMB.formatters.integer({ locale: 12 });
// @ts-expect-error Currency must be a string.
AMB.formatters.currency({ currency: 123 });
// @ts-expect-error Grouping uses the standard Intl type.
AMB.formatters.decimal(2, { useGrouping: 42 });
// @ts-expect-error Style must be an Intl number format style.
AMB.formatters.percent(2, { style: 'unknown' });
// @ts-expect-error Fraction digits must be numeric.
AMB.formatters.percentFromRatio(2, { maximumFractionDigits: '2' });
