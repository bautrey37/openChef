export type Tab = 'cook' | 'pantry' | 'settings'

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  {
    id: 'cook',
    label: 'Cook',
    icon: (
      <>
        <path d="M5 11h14v3a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6z" />
        <path d="M3 11h18" />
        <path d="M10 7.5c0-1.2 1-1.6 1-2.8M14 7.5c0-1.2 1-1.6 1-2.8" />
      </>
    ),
  },
  {
    id: 'pantry',
    label: 'Pantry',
    icon: (
      <>
        <path d="M8 3h8v3H8z" />
        <path d="M7 6h10a1 1 0 0 1 1 1v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7a1 1 0 0 1 1-1z" />
        <path d="M9 12h6M9 15h4" />
      </>
    ),
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: (
      <>
        <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
        <circle cx="15" cy="6" r="2" />
        <circle cx="9" cy="12" r="2" />
        <circle cx="17" cy="18" r="2" />
      </>
    ),
  },
]

type Props = { current: Tab; alerts?: Partial<Record<Tab, string>>; onSelect: (tab: Tab) => void }

export function TabBar({ current, alerts = {}, onSelect }: Props) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className="tabbar__tab"
          aria-current={current === tab.id ? 'page' : undefined}
          onClick={() => onSelect(tab.id)}
        >
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {tab.icon}
          </svg>
          {tab.label}
          {alerts[tab.id] && (
            <>
              <span className="tabbar__dot" aria-hidden="true" />
              <span className="visually-hidden">, {alerts[tab.id]}</span>
            </>
          )}
        </button>
      ))}
    </nav>
  )
}
