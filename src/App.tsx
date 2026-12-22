import { useState, useEffect } from 'react';
import { usePersistedState } from './hooks/usePersistedState';
import { addToHistory } from './utils/promptHistory';
import { PromptInput } from './components/PromptInput';
import { ComponentCard } from './components/ComponentCard';
import { useComponentGenerator } from './hooks/useComponentGenerator';
import type { Provider } from './types';
import './App.css';

const PROVIDER_CONFIG = {
  anthropic: { label: 'Anthropic', placeholder: 'sk-ant-...' },
  google: { label: 'Google', placeholder: 'AIza...' },
} as const;

function App() {
  const [apiKey, setApiKey] = usePersistedState('rcg:apiKey', '');
  const [showKey, setShowKey] = useState(false);
  const [provider, setProvider] = usePersistedState<Provider>('rcg:provider', 'google', (raw) => {
    if (raw !== 'anthropic' && raw !== 'google') throw new Error('invalid provider');
    return raw;
  });
  const [history, setHistory] = usePersistedState<string[]>('rcg:history', [], (raw) => {
    if (!Array.isArray(raw)) throw new Error('invalid history');
    return raw.filter((item): item is string => typeof item === 'string');
  });
  const [envKeys, setEnvKeys] = useState<Record<Provider, boolean>>({
    anthropic: false,
    google: false,
  });
  const { components, isLoading, error, generate, removeComponent, clearAll } =
    useComponentGenerator();

  useEffect(() => {
    fetch('/api/config')
      .then((res) => res.json())
      .then((data) => setEnvKeys(data.envKeys))
      .catch(() => {});
  }, []);

  const hasEnvKey = envKeys[provider];

  const handleGenerate = (prompt: string) => {
    if (!apiKey.trim() && !hasEnvKey) {
      alert(`${PROVIDER_CONFIG[provider].label} API 키를 입력하거나 .env에 설정해주세요.`);
      return;
    }
    setHistory((prev) => addToHistory(prev, prompt));
    generate(prompt, apiKey || undefined, provider);
  };

  const handleProviderChange = (newProvider: Provider) => {
    setProvider(newProvider);
    setApiKey('');
  };

  const activeProvider = PROVIDER_CONFIG[provider].label;

  return (
    <div className="app">
      <header className="menubar">
        <div className="menubar-brand">
          <span className="brand-mark" aria-hidden="true">RC</span>
          <span className="brand-name">React 컴포넌트 생성기</span>
        </div>
        <div className="menubar-status" aria-label="현재 작업 상태">
          <span>
            공급자 <strong>{activeProvider}</strong>
          </span>
          <span>
            컴포넌트 <strong>{components.length}개</strong>
          </span>
        </div>
      </header>

      <main className="desktop">
        <div className="workspace">
          <section className="window composer-panel" aria-labelledby="composer-title">
            <div className="window-title">
              <span className="close-box" aria-hidden="true" />
              <span className="window-title-text" id="composer-title">새 컴포넌트</span>
            </div>
            <div className="window-body">
              <PromptInput onGenerate={handleGenerate} isLoading={isLoading} history={history} />
            </div>
          </section>

          <aside className="window settings-panel" aria-labelledby="settings-title">
            <div className="window-title">
              <span className="close-box" aria-hidden="true" />
              <span className="window-title-text" id="settings-title">실행 설정</span>
            </div>
            <div className="window-body">
              <div className="provider-select">
                <label htmlFor="provider">AI 공급자</label>
                <select
                  id="provider"
                  value={provider}
                  onChange={(e) => handleProviderChange(e.target.value as Provider)}
                >
                  {Object.entries(PROVIDER_CONFIG).map(([key, { label }]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="api-key-input">
                <label htmlFor="api-key">API 키</label>
                <div className="api-key-field">
                  <input
                    id="api-key"
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={
                      hasEnvKey
                        ? '서버 키 사용 중 (직접 입력으로 덮어쓰기 가능)'
                        : PROVIDER_CONFIG[provider].placeholder
                    }
                  />
                  <button
                    className="btn-toggle-key"
                    onClick={() => setShowKey(!showKey)}
                    type="button"
                  >
                    {showKey ? '숨기기' : '보기'}
                  </button>
                </div>
                <p className={`key-status ${hasEnvKey ? 'key-status--ready' : ''}`}>
                  {hasEnvKey ? '.env 키가 연결되어 있습니다.' : '직접 입력하거나 서버 환경변수를 설정하세요.'}
                </p>
              </div>
            </div>
          </aside>
        </div>

        {error && (
          <div className="error-banner" role="alert">
            <span className="error-icon" aria-hidden="true">!</span>
            <p>{error}</p>
          </div>
        )}

        <section className="results-section" aria-label="생성 결과">
          {components.length > 0 && (
            <div className="results-header">
              <h2>생성된 컴포넌트 {components.length}개</h2>
              <button className="btn-clear" onClick={clearAll}>
                전체 삭제
              </button>
            </div>
          )}

          {components.length === 0 && !isLoading && (
            <div className="empty-state">
              <div className="empty-icon" aria-hidden="true">
                <div className="empty-doc">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
              <div className="empty-copy">
                <h2>아직 만든 컴포넌트가 없어요</h2>
                <p>만들고 싶은 UI를 적고 [컴포넌트 생성]을 누르면, 이 자리에 미리보기와 코드가 열립니다.</p>
              </div>
            </div>
          )}

          {isLoading && (
            <div className="window loading-card" role="status">
              <div className="window-title">
                <span className="close-box" aria-hidden="true" />
                <span className="window-title-text">생성 중</span>
              </div>
              <div className="window-body">
                <p>컴포넌트를 생성하고 있습니다...</p>
                <div className="progress" aria-hidden="true">
                  <div className="progress-fill" />
                </div>
              </div>
            </div>
          )}

          <div className="results-grid">
            {components.map((component) => (
              <ComponentCard
                key={component.id}
                component={component}
                onRemove={removeComponent}
                onRegenerate={handleGenerate}
                isLoading={isLoading}
              />
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
