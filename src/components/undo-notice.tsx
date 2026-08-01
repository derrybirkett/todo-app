'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { restoreTodo } from '@/actions/todos'

// How long the notice sticks around before quietly dismissing itself.
export const UNDO_TIMEOUT_MS = 6000

/** The minimum a delete needs to remember to be undoable. */
export type DeletedTodo = { title: string; completed: boolean }

/**
 * Single-slot undo buffer for the most recent delete. There is deliberately no
 * stack: a second delete replaces the pending one, and a successful undo (or
 * the auto-dismiss timer) empties the slot so `u` becomes a no-op again.
 */
export function useUndoDelete() {
  const [deleted, setDeleted] = useState<DeletedTodo | null>(null)
  const [, startTransition] = useTransition()

  // Mirror into a ref so the single window keydown handler always reads the
  // latest value without needing to reattach.
  const deletedRef = useRef(deleted)
  useEffect(() => {
    deletedRef.current = deleted
  }, [deleted])

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])
  useEffect(() => clearTimer, [clearTimer])

  const recordDeletion = useCallback(
    (todo: DeletedTodo) => {
      // Replace, never stack — and restart the dismiss timer with it.
      clearTimer()
      setDeleted({ title: todo.title, completed: todo.completed })
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        setDeleted(null)
      }, UNDO_TIMEOUT_MS)
    },
    [clearTimer]
  )

  const undoDelete = useCallback(() => {
    const pending = deletedRef.current
    if (!pending) return // nothing deleted, or already undone/dismissed
    clearTimer()
    deletedRef.current = null
    setDeleted(null)
    startTransition(() => {
      void restoreTodo(pending.title, pending.completed)
    })
  }, [clearTimer])

  return { deleted, recordDeletion, undoDelete }
}

/**
 * One quiet line naming the deleted todo, with an Undo control. Kept inline
 * (no floating chrome, no modal) and sized so the control clears the 44px
 * touch-target minimum on phones.
 */
export function UndoNotice({
  title,
  onUndo,
}: {
  title: string
  onUndo: () => void
}) {
  return (
    <div
      data-testid="undo-notice"
      role="status"
      aria-live="polite"
      className="flex w-full min-w-0 items-center gap-2 text-sm text-muted-foreground"
    >
      <span data-testid="undo-notice-text" className="min-w-0 flex-1 truncate">
        Deleted &ldquo;{title}&rdquo;
      </span>
      <Button
        type="button"
        variant="link"
        size="sm"
        onClick={onUndo}
        className="min-h-11 min-w-11 shrink-0 px-3 text-sm"
      >
        Undo
      </Button>
    </div>
  )
}
