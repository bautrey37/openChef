import { type CSSProperties, useEffect } from 'react'
import { BackIcon, ChevronIcon, OpenIcon } from '../cook/icons'
import { REPO, type UpdateState, checkForUpdate, installUpdate, useUpdate } from '../update'

type Props = { onBack: () => void }

function versionOf(update: UpdateState) {
  return 'version' in update ? update.version : null
}

function bugReportUrl(update: UpdateState) {
  const version = versionOf(update)
  const android = navigator.userAgent.match(/Android [\d.]+/)?.[0]
  const details = version
    ? [`openChef ${version}, Android app`, android].filter(Boolean)
    : ['openChef in a browser', navigator.userAgent]
  const body = `**What happened?**\n\n\n**What did you expect?**\n\n\n---\n${details.join('\n')}`
  return `${REPO}/issues/new?body=${encodeURIComponent(body)}`
}

function Link({ href, title, detail }: { href: string; title: string; detail?: string }) {
  return (
    <a className="link-row" href={href} target="_blank" rel="noreferrer">
      <span>
        <span className="link-row__title">{title}</span>
        {detail && <span className="muted link-row__detail">{detail}</span>}
      </span>
      <OpenIcon size={18} />
    </a>
  )
}

function UpdateButton({ update }: { update: UpdateState }) {
  switch (update.status) {
    case 'failed':
      return (
        <button type="button" className="button" onClick={() => void checkForUpdate()}>
          Try again
        </button>
      )
    case 'available':
      return (
        <button type="button" className="button button--primary" onClick={() => void installUpdate()}>
          Update
        </button>
      )
    case 'downloading': {
      const percent = Math.round(update.progress * 100)
      return (
        <button
          type="button"
          className="button button--primary button--progress"
          style={{ '--progress': `${percent}%` } as CSSProperties}
          aria-label={`Downloading, ${percent}%`}
          disabled
        >
          {percent}%
        </button>
      )
    }
    default:
      return null
  }
}

function UpdateCard({ update }: { update: UpdateState }) {
  if (update.status === 'browser') {
    return (
      <div className="card settings-card">
        <Link
          href={`${REPO}/releases/latest`}
          title="Get the Android app"
          detail="From GitHub. This browser version updates with your server."
        />
      </div>
    )
  }

  const version = versionOf(update)
  let title = version ? `openChef ${version}` : 'openChef'
  let line = <p className="muted">Checking for updates…</p>
  if (update.status === 'available' || update.status === 'downloading') {
    title = `openChef ${update.release.version} is out`
    line =
      update.status === 'available' && update.error ? (
        <p className="error">{update.error}</p>
      ) : (
        <p className="muted">You have {update.version}</p>
      )
  } else if (update.status === 'current') {
    line = <p className="muted">Up to date</p>
  } else if (update.status === 'failed') {
    line = <p className="muted">Can't check for updates</p>
  } else if (update.status === 'test') {
    line = <p className="muted">Test builds don't check for updates</p>
  }

  return (
    <div className="card settings-card">
      <section className="settings-section settings-row" aria-labelledby="update">
        <div>
          <h2 id="update">{title}</h2>
          {line}
        </div>
        <UpdateButton update={update} />
      </section>
    </div>
  )
}

export function AboutScreen({ onBack }: Props) {
  const update = useUpdate()
  const version = versionOf(update)

  useEffect(() => {
    void checkForUpdate()
  }, [])

  return (
    <main className="screen">
      <header className="page-header">
        <button type="button" className="icon-button icon-button--plain" aria-label="Back to Settings" onClick={onBack}>
          <BackIcon size={22} />
        </button>
        <h1>About &amp; updates</h1>
      </header>

      <UpdateCard update={update} />

      <div className="card settings-card">
        <Link href={`${REPO}/releases`} title="What's new" />
        <Link href={`${REPO}/blob/main/docs/user-guide.md`} title="User guide" />
        <Link href={bugReportUrl(update)} title="Report a problem" />
      </div>

      <p className="muted credit">
        {version ? `openChef ${version}` : 'openChef'} · free and open source (AGPL-3.0)
        <br />
        <a href={REPO} target="_blank" rel="noreferrer">
          Source code
        </a>
      </p>
    </main>
  )
}

export function AboutRow({ onOpen }: { onOpen: () => void }) {
  const update = useUpdate()
  let line: React.ReactNode = 'Get the Android app'
  if (update.status === 'available' || update.status === 'downloading') {
    line = (
      <>
        <span className="dot" aria-hidden="true" />
        {update.release.version} is out
      </>
    )
  } else if ('version' in update) {
    line = `openChef ${update.version}`
  } else if (update.status === 'starting') {
    line = 'openChef'
  }

  return (
    <div className="card settings-card">
      <button type="button" className="link-row" onClick={onOpen}>
        <span>
          <span className="link-row__title">About &amp; updates</span>
          <span className="muted link-row__detail">{line}</span>
        </span>
        <ChevronIcon />
      </button>
    </div>
  )
}
