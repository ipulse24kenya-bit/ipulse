import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { isAdminPath, usePathname } from './lib/router'

// The CMS is code-split: public visitors never download it.
const AdminApp = lazy(() => import('./admin/AdminApp'))

function Root() {
  const pathname = usePathname()

  if (isAdminPath(pathname)) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-gray-950 flex items-center justify-center">
            <div className="w-8 h-8 rounded-full border-2 border-red-600 border-t-transparent animate-spin" />
          </div>
        }
      >
        <AdminApp />
      </Suspense>
    )
  }

  return <App />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
