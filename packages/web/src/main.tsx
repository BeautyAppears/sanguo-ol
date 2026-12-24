import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import { ErrorBoundary } from './components/ErrorBoundary.js';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  // 不套用开发期双挂载 StrictMode，避免手机端调试 Phaser 战场时连续创建/销毁双 WebGL 上下文触发黑屏
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>,
  );
}
