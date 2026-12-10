export type PortfolioLanguage = 'it' | 'en';

const numberFormats = (locale: string) => ({
  money: new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true }),
  signedMoney: new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true, signDisplay: 'exceptZero' }),
  percent: new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' }),
  quantity: new Intl.NumberFormat(locale, { maximumFractionDigits: 8 }),
});

export const PORTFOLIO_NUMBERS = { it: numberFormats('it-IT'), en: numberFormats('en-GB') };
export const PORTFOLIO_MESSAGES = {
  it: {
    daily: 'Variazione giornaliera', unavailable: 'non disponibile', profit: 'Guadagno o perdita della posizione',
    trend: (ticker: string, count: number) => `${ticker}: andamento simulato degli ultimi ${count} campioni`,
    select: 'Seleziona strumento', search: 'Cerca strumento, ticker o categoria...', open: 'Apri ricerca strumenti',
    none: 'Nessuno strumento trovato', choose: 'Seleziona', cancel: 'Chiudi', invalid: 'Seleziona uno strumento valido',
    quantity: 'Inserisci una quantità positiva. Sono ammesse quantità frazionarie solo per le criptovalute.',
    duplicate: (name: string) => `${name} è già presente nel portafoglio. Scegli un altro strumento.`,
  },
  en: {
    daily: 'Daily change', unavailable: 'unavailable', profit: 'Position profit or loss',
    trend: (ticker: string, count: number) => `${ticker}: simulated trend over the last ${count} samples`,
    select: 'Select instrument', search: 'Search instrument, ticker or category...', open: 'Open instrument search',
    none: 'No instruments found', choose: 'Select', cancel: 'Close', invalid: 'Select a valid instrument',
    quantity: 'Enter a positive quantity. Fractional quantities are allowed only for cryptocurrencies.',
    duplicate: (name: string) => `${name} is already in the portfolio. Choose another instrument.`,
  },
} as const;

const subtitles: Readonly<Record<string, string>> = {
  'Paesi Bassi': 'Netherlands', Germania: 'Germany', Italia: 'Italy',
  'Indice FTSE All-World': 'FTSE All-World index', 'Indice S&P 500': 'S&P 500 index',
  'Obbligazioni globali': 'Global bonds', 'Scadenza 2030': 'Matures in 2030',
  'Scadenza 2032': 'Matures in 2032', 'Scadenza 2036': 'Matures in 2036',
};
export const portfolioSubtitle = (subtitle: string, language: PortfolioLanguage): string =>
  language === 'en' ? subtitles[subtitle] ?? subtitle : subtitle;
