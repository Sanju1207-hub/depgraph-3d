import { useEffect, useRef, useState } from 'react'

interface TokenPopoverProps {
  token: string
  open: boolean
  onTokenChange: (token: string) => void
  onSave: () => boolean
  onToggle: () => void
}

export default function TokenPopover({ token, open, onTokenChange, onSave, onToggle }: TokenPopoverProps) {
  const [saved, setSaved] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const wasOpenRef = useRef(false)

  useEffect(() => {
    if (open) {
      inputRef.current?.focus()
      wasOpenRef.current = true
    } else if (wasOpenRef.current) {
      triggerRef.current?.focus()
      wasOpenRef.current = false
    }
  }, [open])

  return (
    <div className="token-control">
      <button
        ref={triggerRef}
        type="button"
        className={`token-trigger ${open ? 'active' : ''}`}
        aria-label="GitHub token settings"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={onToggle}
      >
        Token
      </button>
      {open && (
        <div className="token-popover" role="dialog" aria-label="GitHub token settings">
          <label htmlFor="github-token">GITHUB TOKEN</label>
          <input
            ref={inputRef}
            id="github-token"
            type="password"
            autoComplete="off"
            placeholder="Personal access token"
            value={token}
            onChange={(event) => {
              onTokenChange(event.target.value)
              setSaved(false)
            }}
          />
          <div className="token-popover-footer">
            <span>Session only</span>
            <button type="button" onClick={() => setSaved(onSave())}>{saved ? 'Saved' : 'Save'}</button>
          </div>
        </div>
      )}
    </div>
  )
}
