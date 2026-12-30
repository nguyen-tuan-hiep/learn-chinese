import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { StudyErrorBoundary } from './components/StudyErrorBoundary'
import { recoverPendingRestoreSettings } from './lib/restoreJournal'
import { startSync } from './lib/sync'
import './index.css'

// The hanzi font's 200 KB of @font-face rules, apart: in the page's own CSS they held up the first paint.
void import('lxgw-wenkai-gb-web/lxgwwenkaigb-regular/result.css')

// iOS home-screen apps report navigator.standalone; mark the page so layout can pad for the rounded screen corners.
if ((navigator as Navigator & { standalone?: boolean }).standalone || window.matchMedia('(display-mode: standalone)').matches) {
  document.documentElement.classList.add('standalone')
}

void recoverPendingRestoreSettings().finally(() => { startSync(); createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StudyErrorBoundary><App /></StudyErrorBoundary>
  </StrictMode>,
) })
