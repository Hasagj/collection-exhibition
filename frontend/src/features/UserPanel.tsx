import { useEffect, useState } from 'react'
import { ChevronDown, FolderOpen, Palette, Smile, X } from 'lucide-react'
import type { Theme, UserPage } from '../app/App'
export function UserPanel({ page, setPage, currentTheme, onThemeChange, close }: {
  page: UserPage | null
  setPage: (value: UserPage) => void
  currentTheme: Theme
  onThemeChange: (value: Theme) => void
  close: () => void
}) {
  const [themesOpen, setThemesOpen] = useState(false)
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [close])

  return <>
    <button className="panel-scrim" aria-label="Закрыть меню пользователя" onClick={close} />
    <aside id="user-panel" className="side-panel user-panel" aria-label="Меню пользователя">
      <div className="user-panel-head">
        <span className="user-mark"><Smile /><span>Вы</span></span>
        <button className="icon-button" aria-label="Закрыть меню пользователя" onClick={close}><X /></button>
      </div>
      <nav className="user-navigation" aria-label="Профиль пользователя">
        <button className="user-nav-row" aria-current={page === 'profile' ? 'page' : undefined}
          onClick={() => setPage('profile')}><Smile />Профиль</button>
        <button className="user-nav-row" aria-current={page === 'collections' ? 'page' : undefined}
          onClick={() => setPage('collections')}><FolderOpen />Коллекции</button>
        <details className="user-nav-details" open={themesOpen} onToggle={(event) => setThemesOpen(event.currentTarget.open)}>
          <summary className="user-nav-row"><Palette />Темы<ChevronDown className="theme-chevron" /></summary>
          <div className="theme-submenu">
            <button className="user-nav-row theme-choice-row" aria-current={currentTheme === 'aero' ? 'true' : undefined}
              onClick={() => onThemeChange('aero')}><span className="theme-swatch aero-swatch" />Frutiger Aero</button>
            <button className="user-nav-row theme-choice-row" aria-current={currentTheme === 'chrome' ? 'true' : undefined}
              onClick={() => onThemeChange('chrome')}><span className="theme-swatch chrome-swatch" />Chrome core</button>
            <button className="user-nav-row theme-choice-row" aria-current={currentTheme === 'vectorheart' ? 'true' : undefined}
              onClick={() => onThemeChange('vectorheart')}><span className="theme-swatch vector-swatch" />Vectorheart</button>
            <button className="user-nav-row theme-choice-row" aria-current={currentTheme === 'dorfic' ? 'true' : undefined}
              onClick={() => onThemeChange('dorfic')}><span className="theme-swatch dorf-swatch" />DORFic</button>
          </div>
        </details>
      </nav>
    </aside>
  </>
}
