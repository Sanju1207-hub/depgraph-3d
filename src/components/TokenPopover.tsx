import { AnimatePresence, motion } from 'framer-motion'
import { KeyRound } from 'lucide-react'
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
        className={`icon-button token-trigger ${open ? 'active' : ''}`}
        aria-label="GitHub token settings"
        aria-expanded={open}
        aria-haspopup="dialog"
        title="GitHub token"
        onClick={onToggle}
      >
        <KeyRound size={15} aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="token-popover hud-panel"
            role="dialog"
            aria-label="GitHub token settings"
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <label htmlFor="github-token">OPTIONAL GITHUB TOKEN</label>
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
            <div>
              <span>Stored for this browser session.</span>
              <button type="button" onClick={() => setSaved(onSave())}>{saved ? 'Saved' : 'Save'}</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
