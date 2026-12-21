import { type FormEvent, type ReactNode, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { Idea } from '../api'
import { MicButton } from '../dictation/MicButton'
import { useDictation } from '../dictation/useDictation'
import { CloseIcon, PencilIcon, PotIcon, SendIcon } from './icons'
import { duration } from './recipe'
import type { Message, Outcome } from './session'

function Avatar() {
  return (
    <span aria-hidden="true" className="avatar">
      <PotIcon size={16} />
    </span>
  )
}

type MessagesProps = {
  messages: Message[]
  pending: boolean
  onPick: (idea: Idea) => void
  onOpenRecipe: () => void
  onRetry: (text: string) => void
}

export function Messages({ messages, pending, onPick, onOpenRecipe, onRetry }: MessagesProps) {
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const scroller = list.current?.parentElement
    if (scroller) scroller.scrollTop = scroller.scrollHeight
  }, [messages.length, pending])

  return (
    <div ref={list} className="messages" aria-live="polite">
      {messages.map((message) =>
        message.role === 'user' ? (
          <div key={message.id} className="message message--user">
            <p className="bubble">{message.text}</p>
            {message.failed && (
              <div className="message__failed" role="alert">
                <p>{message.failed}</p>
                <button type="button" className="text-button" onClick={() => onRetry(message.text)}>
                  Try again
                </button>
              </div>
            )}
          </div>
        ) : (
          <div key={message.id} className="message message--assistant">
            <Avatar />
            <div className="message__body">
              <p>{message.text}</p>
              {message.ideas.length > 0 && (
                <ul className="ideas" aria-label="Ideas">
                  {message.ideas.map((idea) => (
                    <li key={idea.title}>
                      <button type="button" className="idea" onClick={() => onPick(idea)}>
                        <span className="idea__top">
                          <span className="idea__title">{idea.title}</span>
                          {idea.minutes > 0 && <span className="idea__time">{duration(idea.minutes)}</span>}
                        </span>
                        <span className="idea__summary">{idea.summary}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <Receipt outcome={message.outcome} onOpen={onOpenRecipe} />
            </div>
          </div>
        ),
      )}
      {pending && (
        <div className="message message--assistant">
          <Avatar />
          <p className="message__body muted thinking" role="status">
            Thinking
            <span aria-hidden="true" className="thinking__dots">
              <span />
              <span />
              <span />
            </span>
          </p>
        </div>
      )}
    </div>
  )
}

function Receipt({ outcome, onOpen }: { outcome: Outcome; onOpen: () => void }) {
  if (outcome.kind === 'none') return null
  if (outcome.kind === 'unchanged') return <p className="receipt-note">Recipe unchanged</p>
  const label =
    outcome.kind === 'opened'
      ? 'Open the recipe'
      : `Recipe updated: ${outcome.count} ${outcome.count === 1 ? 'change' : 'changes'}`
  if (outcome.undone) {
    return (
      <p className="receipt-note">
        <del className="strike">{label}</del> Undone
      </p>
    )
  }
  return (
    <button type="button" className="receipt" onClick={onOpen}>
      <PencilIcon size={16} />
      {label}
    </button>
  )
}

export type Toast = { text: string; action: 'undo' | 'restore' | null }

const MAX_MESSAGE = 2000

type DockProps = {
  lead?: ReactNode
  draft: string
  placeholder: string
  chips: string[]
  chipsSlot?: HTMLElement
  pending: boolean
  toast: Toast | null
  onDraft: (draft: string) => void
  onSend: (text: string) => void
  onToastAction: () => void
  onDismissToast: () => void
  change: string | null
  onUndoChange: () => void
  onKeepChange: () => void
}

export function Dock(props: DockProps) {
  const { draft, pending, toast } = props
  const cantSend = pending || !draft.trim()
  const dictation = useDictation(draft, props.onDraft, MAX_MESSAGE)

  function send(text: string) {
    dictation.cancel()
    props.onSend(text)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!cantSend) send(draft)
  }

  const chips = props.chips.length > 0 && (
    <div className="chips">
      {props.chips.map((chip) => (
        <button key={chip} type="button" className="chip" disabled={pending} onClick={() => send(chip)}>
          {chip}
        </button>
      ))}
    </div>
  )

  return (
    <div className="dock">
      {props.chipsSlot && createPortal(chips, props.chipsSlot)}
      {toast ? (
        <div className="toast" role="status">
          <p>{toast.text}</p>
          {toast.action && (
            <button type="button" className="toast__action" onClick={props.onToastAction}>
              Undo
            </button>
          )}
          <button type="button" className="toast__close" aria-label="Dismiss" onClick={props.onDismissToast}>
            <CloseIcon size={18} />
          </button>
        </div>
      ) : (
        props.change !== null && (
          <div className="toast toast--change" role="status">
            <span aria-hidden="true" className="toast__swatch" />
            <p>{props.change}</p>
            <button type="button" className="toast__action" onClick={props.onUndoChange}>
              Undo
            </button>
            <button type="button" className="toast__action" onClick={props.onKeepChange}>
              Keep
            </button>
          </div>
        )
      )}
      {!props.chipsSlot && chips}
      {dictation.problem && (
        <p className="status--error" role="alert">
          {dictation.problem}
        </p>
      )}
      <form className="composer" onSubmit={submit}>
        {props.lead}
        <input
          aria-label="Message"
          value={draft}
          placeholder={props.placeholder}
          autoComplete="off"
          maxLength={MAX_MESSAGE}
          onChange={(event) => props.onDraft(event.target.value)}
        />
        {dictation.supported && <MicButton listening={dictation.listening} onToggle={dictation.toggle} />}
        <button type="submit" className="send" aria-label="Send" disabled={cantSend}>
          <SendIcon size={20} strokeWidth={2.2} />
        </button>
      </form>
    </div>
  )
}
