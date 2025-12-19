import { useState, useEffect } from 'react';
import { getSettings, saveSettings, Settings } from '../../utils/storage';
import iconLogo from '/icon.svg';
import './App.css';

function App() {
  const [settings, setSettings] = useState<Settings>({ language: 'zh-TW' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s);
      setLoading(false);
    });
  }, []);

  const handleLanguageChange = (lang: 'zh-TW' | 'en') => {
    const newSettings = { ...settings, language: lang };
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  if (loading) return <div className="loading">Loading...</div>;

  const popupTranslations = {
    'zh-TW': {
      title: 'Gemini Chat Folders',
      description: '將您的 Gemini 對話整理成資料夾。拖放以重新排列。',
      languageLabel: '語言 / Language',
    },
    'en': {
      title: 'Gemini Chat Folders',
      description: 'Organize your Gemini chats into folders. Drag and drop to rearrange.',
      languageLabel: 'Language / Language',
    }
  };

  const t = popupTranslations[settings.language] || popupTranslations['zh-TW'];

  return (
    <div className="container">
      <div className="header">
        <img src={iconLogo} className="logo" alt="Logo" />
        <h1>{t.title}</h1>
      </div>

      <div className="content">
        <p className="description">
          {t.description}
        </p>

        <div className="settings-group">
          <label>{t.languageLabel}</label>
          <div className="button-group">
            <button
              className={settings.language === 'zh-TW' ? 'active' : ''}
              onClick={() => handleLanguageChange('zh-TW')}
            >
              繁體中文
            </button>
            <button
              className={settings.language === 'en' ? 'active' : ''}
              onClick={() => handleLanguageChange('en')}
            >
              English
            </button>
          </div>
        </div>
      </div>

      <div className="footer">
        {t.title} v{browser.runtime.getManifest().version}
      </div>
    </div>
  );
}

export default App;
