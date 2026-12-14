import { useState } from 'react'
import { Menu, Smile } from 'lucide-react'
import { UserPanel } from '../features/UserPanel'
import { CollectionsPage } from '../features/CollectionsPage'
import { Workspace } from '../features/Workspace'
import type { Collection } from '../types/api'

export type UserPage = 'profile' | 'collections'
type AppPage = UserPage | 'workspace'
export type Theme = 'chrome' | 'vectorheart' | 'dorfic' | 'aero'

export function App() {
  const [collection, setCollection] = useState<Collection>()
  const [userOpen, setUserOpen] = useState(false)
  const [managementOpen, setManagementOpen] = useState(false)
  const [clearSelectionSignal, setClearSelectionSignal] = useState(0)
  const [page, setPage] = useState<AppPage>('profile')
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('collection-theme')
    return saved === 'aero' || saved === 'dorfic' || saved === 'vectorheart' ? saved : 'chrome'
  })

  function changeTheme(value: Theme) {
    localStorage.setItem('collection-theme', value)
    setTheme(value)
  }

  function navigate(value: UserPage) {
    setPage(value)
    setUserOpen(false)
    setManagementOpen(false)
  }

  return <div className="app-shell" data-theme={theme} data-theme-ready>
    <header className="topbar">
      <button className="icon-button avatar" aria-label="Меню пользователя"
        aria-expanded={userOpen} aria-controls={userOpen ? 'user-panel' : undefined}
        onClick={() => {
          const opening = !userOpen
          setUserOpen(opening)
          if (opening) {
            setManagementOpen(false)
            setClearSelectionSignal((value) => value + 1)
          }
        }}><Smile /></button>
      <h1>{page === 'workspace' ? collection?.name : page === 'collections' ? 'Коллекции' : 'Профиль'}</h1>
      {collection && page === 'workspace' && <button className="icon-button management-toggle"
        aria-label="Управление коллекцией" aria-expanded={managementOpen}
        aria-controls={managementOpen ? 'collection-panel' : undefined}
        onClick={() => {
          setUserOpen(false)
          setManagementOpen(!managementOpen)
        }}><Menu /></button>}
    </header>
    <main className="app-main">
      {page === 'profile' && <section className="empty-screen profile-screen" aria-label="Профиль"><h2>Это вы )</h2></section>}
      {page === 'collections' && <CollectionsPage current={collection}
        choose={(value) => {
          setCollection(value)
          setManagementOpen(false)
          setPage('workspace')
        }}
        onDeleted={(id) => setCollection((value) => value?.id === id ? undefined : value)} />}
      {collection && <div className="collection-screen" hidden={page !== 'workspace'}>
        <Workspace key={collection.id} collectionId={collection.id} managementOpen={managementOpen}
          setManagementOpen={setManagementOpen} clearSelectionSignal={clearSelectionSignal}
          shortcutsEnabled={page === 'workspace' && !userOpen} waterEffects={theme === 'aero'} />
      </div>}
      {userOpen && <UserPanel page={page === 'workspace' ? null : page} setPage={navigate} currentTheme={theme} onThemeChange={changeTheme}
        close={() => setUserOpen(false)} />}
    </main>
  </div>
}
