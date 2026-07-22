import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { initI18n } from './i18n'
import './index.css'

// 在 React 渲染前初始化 i18n（默认中文，App 加载配置后会切换到 config.ui.language）
initI18n('zh');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
