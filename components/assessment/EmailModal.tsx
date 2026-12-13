'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

interface EmailModalProps {
  open: boolean
  onSubmit: (email: string) => void
}

export const EmailModal = ({ open, onSubmit }: EmailModalProps) => {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const router = useRouter()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = email.trim()
    if (trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Please enter a valid email address')
      return
    }
    setError('')
    onSubmit(trimmed || 'Anonymous')
  }

  const handleAnonymous = () => {
    onSubmit('Anonymous')
  }

  const handleClose = () => {
    router.push('/')
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) handleClose()
      }}
    >
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Free CEFR Assessment</DialogTitle>
            <DialogDescription asChild>
              <div className="flex flex-col gap-2">
                <span>
                  You can take this free assessment with or without providing your email. Your email
                  will only be used to save your results for future reference should you choose to
                  join the academy. We will never share it with any third party.
                </span>
                <span className="font-medium text-foreground">
                  If you prefer not to share your email, you can take the assessment anonymously —
                  just click &quot;Start Anonymously&quot; below.
                </span>
              </div>
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            <Input
              type="email"
              placeholder="you@example.com (optional)"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (error) setError('')
              }}
              autoFocus
            />
            {error && <p className="mt-1 text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="button" variant="secondary" onClick={handleAnonymous}>
              Start Anonymously
            </Button>
            <Button type="submit">Start with Email</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
