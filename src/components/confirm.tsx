import { createContext, useCallback, useContext, useId, useRef, useState, type ReactNode } from 'react'
import { Button, Field, Modal, Textarea } from './ui'

interface ConfirmOptions {
  title: string
  body?: ReactNode
  confirmLabel?: string
  tone?: 'primary' | 'danger' | 'success'
  /** Ask for a note (e.g. a rejection reason). */
  note?: { label: string; required?: boolean; placeholder?: string }
}

/** Resolves to the note text ('' when no note asked) on confirm, or null on cancel. */
type ConfirmFn = (o: ConfirmOptions) => Promise<string | null>

const Ctx = createContext<ConfirmFn>(async () => null)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null)
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const resolver = useRef<(v: string | null) => void>(() => {})
  const id = useId()

  const confirm = useCallback<ConfirmFn>((o) => {
    setOpts(o)
    setNote('')
    setErr('')
    return new Promise((res) => (resolver.current = res))
  }, [])

  const close = (v: string | null) => {
    resolver.current(v)
    setOpts(null)
  }

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <Modal
        open={Boolean(opts)}
        onClose={() => close(null)}
        title={opts?.title ?? ''}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => close(null)}>
              Cancel
            </Button>
            <Button
              variant={opts?.tone === 'danger' ? 'danger' : opts?.tone === 'success' ? 'success' : 'primary'}
              className={opts?.tone === 'danger' ? '!bg-red-700 !text-white hover:!bg-red-800' : ''}
              onClick={() => {
                if (opts?.note?.required && note.trim().length < 3) {
                  setErr('Please give a short reason (at least 3 characters).')
                  return
                }
                close(note.trim())
              }}
            >
              {opts?.confirmLabel ?? 'Confirm'}
            </Button>
          </>
        }
      >
        {opts?.body && <div className="text-[15px] text-ink-2">{opts.body}</div>}
        {opts?.note && (
          <Field label={opts.note.label} required={opts.note.required} error={err} htmlFor={id} className="mt-4">
            <Textarea
              id={id}
              rows={3}
              value={note}
              invalid={Boolean(err)}
              placeholder={opts.note.placeholder}
              onChange={(e) => setNote(e.target.value)}
              autoFocus
            />
          </Field>
        )}
      </Modal>
    </Ctx.Provider>
  )
}

export const useConfirm = () => useContext(Ctx)
