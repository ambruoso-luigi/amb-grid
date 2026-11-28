import { useEffect, useState } from 'react';
import { readDemoLanguage } from '../../../src/demo/demo-language-switch.js';
import { InventoryWorkspace } from './components/InventoryWorkspace';
import { ReactHero } from './components/ReactHero';
import { ReactGettingStarted } from './components/ReactGettingStarted';

type Language = 'it' | 'en';

export default function App() {
  const [language, setLanguage] = useState<Language>(() => readDemoLanguage());

  useEffect(() => {
    document.body.classList.add('amb-react-demo-active');
    const syncLanguage = (event: Event) => setLanguage((event as CustomEvent<{ language: Language }>).detail.language);
    window.addEventListener('amb-demo-language-change', syncLanguage);

    return () => {
      document.body.classList.remove('amb-react-demo-active');
      window.removeEventListener('amb-demo-language-change', syncLanguage);
    };
  }, []);

  return (
    <main className="react-demo-page">
      <ReactHero language={language} />
      <section aria-label={language === 'it' ? 'Demo di integrazione React' : 'React integration demo'} className="react-demo-panel">
        <InventoryWorkspace language={language} />
      </section>
      <ReactGettingStarted language={language} />
    </main>
  );
}
