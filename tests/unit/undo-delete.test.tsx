import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

// Mock server actions
const toggleTodoMock = vi.fn()
const deleteTodoMock = vi.fn()
const updateTodoMock = vi.fn()
const restoreTodoMock = vi.fn()

vi.mock('@/actions/todos', () => ({
  toggleTodo: (...args: unknown[]) => toggleTodoMock(...args),
  deleteTodo: (...args: unknown[]) => deleteTodoMock(...args),
  updateTodo: (...args: unknown[]) => updateTodoMock(...args),
  restoreTodo: (...args: unknown[]) => restoreTodoMock(...args),
}))

import { TodoListClient } from '@/components/todo-list-client'
import { UNDO_TIMEOUT_MS } from '@/components/undo-notice'

type FakeTodo = {
  id: string
  title: string
  completed: boolean
  createdAt: Date
  updatedAt: Date
}

const makeTodos = (n: number, overrides: Partial<FakeTodo>[] = []): FakeTodo[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `id-${i}`,
    title: `Todo ${i}`,
    completed: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides[i],
  }))

beforeEach(() => {
  toggleTodoMock.mockReset()
  deleteTodoMock.mockReset()
  updateTodoMock.mockReset()
  restoreTodoMock.mockReset()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Undo last delete — the notice', () => {
  it('shows an inline notice naming the deleted todo after pressing "d"', () => {
    render(<TodoListClient todos={makeTodos(3)} />)
    expect(screen.queryByTestId('undo-notice')).not.toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'j' })
    fireEvent.keyDown(window, { key: 'd' })

    const notice = screen.getByTestId('undo-notice')
    expect(notice).toBeInTheDocument()
    expect(notice).toHaveTextContent('Todo 1')
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
  })

  it('shows the notice when the row delete button is used (mouse / touch)', () => {
    render(<TodoListClient todos={makeTodos(3)} />)

    const deleteButtons = screen.getAllByRole('button', { name: 'Delete todo' })
    fireEvent.click(deleteButtons[2])

    expect(deleteTodoMock).toHaveBeenCalledWith('id-2')
    const notice = screen.getByTestId('undo-notice')
    expect(notice).toHaveTextContent('Todo 2')
  })

  it('replaces the notice on a second delete rather than stacking a new one', () => {
    render(<TodoListClient todos={makeTodos(3)} />)

    fireEvent.keyDown(window, { key: 'd' })
    expect(screen.getByTestId('undo-notice')).toHaveTextContent('Todo 0')

    fireEvent.keyDown(window, { key: 'j' })
    fireEvent.keyDown(window, { key: 'd' })

    // Exactly one notice, showing only the most recent delete.
    expect(screen.getAllByTestId('undo-notice')).toHaveLength(1)
    expect(screen.getByTestId('undo-notice')).toHaveTextContent('Todo 1')
    expect(screen.getByTestId('undo-notice')).not.toHaveTextContent('Todo 0')
  })

  it('auto-dismisses the notice after a short delay', () => {
    vi.useFakeTimers()
    render(<TodoListClient todos={makeTodos(3)} />)

    fireEvent.keyDown(window, { key: 'd' })
    expect(screen.getByTestId('undo-notice')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(UNDO_TIMEOUT_MS - 1)
    })
    expect(screen.getByTestId('undo-notice')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(2)
    })
    expect(screen.queryByTestId('undo-notice')).not.toBeInTheDocument()
  })

  it('the second delete restarts the auto-dismiss timer instead of inheriting the first', () => {
    vi.useFakeTimers()
    render(<TodoListClient todos={makeTodos(3)} />)

    fireEvent.keyDown(window, { key: 'd' })
    act(() => {
      vi.advanceTimersByTime(UNDO_TIMEOUT_MS - 100)
    })

    fireEvent.keyDown(window, { key: 'j' })
    fireEvent.keyDown(window, { key: 'd' })

    // The first delete's timer must not dismiss the replacement notice.
    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(screen.getByTestId('undo-notice')).toHaveTextContent('Todo 1')
  })
})

describe('Undo last delete — restoring', () => {
  it('restores the most recently deleted todo when "u" is pressed', () => {
    render(<TodoListClient todos={makeTodos(3)} />)

    fireEvent.keyDown(window, { key: 'j' })
    fireEvent.keyDown(window, { key: 'd' })
    fireEvent.keyDown(window, { key: 'u' })

    expect(restoreTodoMock).toHaveBeenCalledTimes(1)
    expect(restoreTodoMock).toHaveBeenCalledWith('Todo 1', false)
  })

  it('restores the original completed state, not just the title', () => {
    const todos = makeTodos(2, [{}, { title: 'Was done', completed: true }])
    render(<TodoListClient todos={todos} />)

    fireEvent.keyDown(window, { key: 'j' })
    fireEvent.keyDown(window, { key: 'd' })
    fireEvent.keyDown(window, { key: 'u' })

    expect(restoreTodoMock).toHaveBeenCalledWith('Was done', true)
  })

  it('restores the same todo when the Undo control is activated with mouse / touch', () => {
    render(<TodoListClient todos={makeTodos(3)} />)

    fireEvent.keyDown(window, { key: 'j' })
    fireEvent.keyDown(window, { key: 'd' })
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))

    expect(restoreTodoMock).toHaveBeenCalledTimes(1)
    expect(restoreTodoMock).toHaveBeenCalledWith('Todo 1', false)
  })

  it('exposes the Undo control as a focusable native button (Tab + Enter path)', () => {
    render(<TodoListClient todos={makeTodos(3)} />)
    fireEvent.keyDown(window, { key: 'd' })

    const undo = screen.getByRole('button', { name: 'Undo' })
    expect(undo.tagName).toBe('BUTTON')
    expect(undo).not.toHaveAttribute('disabled')

    undo.focus()
    expect(document.activeElement).toBe(undo)

    // A browser turns Enter on a focused button into a click; the window
    // handler must not swallow it first.
    fireEvent.keyDown(undo, { key: 'Enter' })
    fireEvent.click(undo)

    expect(restoreTodoMock).toHaveBeenCalledTimes(1)
    expect(restoreTodoMock).toHaveBeenCalledWith('Todo 0', false)
  })

  it('can undo the deletion of the last remaining todo (empty list)', () => {
    const { rerender } = render(<TodoListClient todos={makeTodos(1)} />)

    fireEvent.keyDown(window, { key: 'd' })
    expect(deleteTodoMock).toHaveBeenCalledWith('id-0')

    // The server re-renders with an empty list; the notice must survive.
    rerender(<TodoListClient todos={[]} />)
    expect(screen.getByTestId('undo-notice')).toHaveTextContent('Todo 0')

    fireEvent.keyDown(window, { key: 'u' })
    expect(restoreTodoMock).toHaveBeenCalledWith('Todo 0', false)
  })

  it('only the most recent delete is undoable — a second "u" does nothing', () => {
    render(<TodoListClient todos={makeTodos(3)} />)

    fireEvent.keyDown(window, { key: 'd' })
    fireEvent.keyDown(window, { key: 'u' })
    expect(restoreTodoMock).toHaveBeenCalledTimes(1)

    // The notice is gone after a successful undo...
    expect(screen.queryByTestId('undo-notice')).not.toBeInTheDocument()

    // ...and pressing `u` again is inert.
    fireEvent.keyDown(window, { key: 'u' })
    expect(restoreTodoMock).toHaveBeenCalledTimes(1)
  })

  it('cannot undo an already-dismissed delete', () => {
    vi.useFakeTimers()
    render(<TodoListClient todos={makeTodos(3)} />)

    fireEvent.keyDown(window, { key: 'd' })
    act(() => {
      vi.advanceTimersByTime(UNDO_TIMEOUT_MS + 1)
    })

    fireEvent.keyDown(window, { key: 'u' })
    expect(restoreTodoMock).not.toHaveBeenCalled()
  })
})

describe('Undo last delete — no-ops and guards', () => {
  it('is a silent no-op when nothing has been deleted', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    render(<TodoListClient todos={makeTodos(3)} />)

    expect(() => {
      fireEvent.keyDown(window, { key: 'u' })
      fireEvent.keyDown(window, { key: 'U' })
    }).not.toThrow()

    expect(restoreTodoMock).not.toHaveBeenCalled()
    expect(screen.queryByTestId('undo-notice')).not.toBeInTheDocument()
    expect(errorSpy).not.toHaveBeenCalled()
    expect(warnSpy).not.toHaveBeenCalled()

    errorSpy.mockRestore()
    warnSpy.mockRestore()
  })

  it('is a silent no-op on an empty list with nothing deleted', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<TodoListClient todos={[]} />)

    expect(() => fireEvent.keyDown(window, { key: 'u' })).not.toThrow()
    expect(restoreTodoMock).not.toHaveBeenCalled()
    expect(errorSpy).not.toHaveBeenCalled()
    errorSpy.mockRestore()
  })

  it('does not undo while typing in an input (isTypingTarget guard)', () => {
    render(
      <div>
        <input data-testid="other-input" />
        <TodoListClient todos={makeTodos(3)} />
      </div>
    )

    fireEvent.keyDown(window, { key: 'd' })
    expect(screen.getByTestId('undo-notice')).toBeInTheDocument()

    const input = screen.getByTestId('other-input') as HTMLInputElement
    input.focus()
    fireEvent.keyDown(input, { key: 'u' })

    expect(restoreTodoMock).not.toHaveBeenCalled()
    // The notice is still there — the keystroke was typed, not consumed.
    expect(screen.getByTestId('undo-notice')).toBeInTheDocument()
  })

  it('does not undo while editing a todo title (the edit input is a typing target)', () => {
    render(<TodoListClient todos={makeTodos(3)} />)

    fireEvent.keyDown(window, { key: 'j' })
    fireEvent.keyDown(window, { key: 'd' })
    fireEvent.keyDown(window, { key: 'e' })

    const input = screen.getByTestId('edit-input') as HTMLInputElement
    fireEvent.keyDown(input, { key: 'u' })

    expect(restoreTodoMock).not.toHaveBeenCalled()
  })

  it('does not undo while the help overlay is open', () => {
    render(<TodoListClient todos={makeTodos(3)} />)

    fireEvent.keyDown(window, { key: 'd' })
    fireEvent.keyDown(window, { key: '?' })
    expect(screen.getByTestId('help-dialog')).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'u' })
    expect(restoreTodoMock).not.toHaveBeenCalled()

    // Closing the overlay hands the shortcut back.
    fireEvent.keyDown(window, { key: 'Escape' })
    fireEvent.keyDown(window, { key: 'u' })
    expect(restoreTodoMock).toHaveBeenCalledTimes(1)
  })

  it('ignores "u" when combined with a modifier key (e.g. Ctrl+U)', () => {
    render(<TodoListClient todos={makeTodos(3)} />)

    fireEvent.keyDown(window, { key: 'd' })
    fireEvent.keyDown(window, { key: 'u', ctrlKey: true })
    fireEvent.keyDown(window, { key: 'u', metaKey: true })

    expect(restoreTodoMock).not.toHaveBeenCalled()
  })
})

describe('Undo last delete — documentation and layout', () => {
  it('documents the "u" shortcut in the keyboard cheatsheet overlay', () => {
    render(<TodoListClient todos={makeTodos(3)} />)
    fireEvent.keyDown(window, { key: '?' })

    expect(screen.getByTestId('help-dialog')).toBeInTheDocument()
    expect(screen.getByText('Undo last delete')).toBeInTheDocument()
    expect(screen.getAllByText('u').length).toBeGreaterThan(0)
  })

  it('truncates long titles and keeps the tap target large enough on mobile', () => {
    const longTitle = 'A'.repeat(300)
    render(<TodoListClient todos={makeTodos(1, [{ title: longTitle }])} />)
    fireEvent.keyDown(window, { key: 'd' })

    const notice = screen.getByTestId('undo-notice')
    // The title line truncates rather than forcing horizontal overflow.
    const label = screen.getByTestId('undo-notice-text')
    expect(label.className).toMatch(/\btruncate\b/)
    expect(label.className).toMatch(/\bmin-w-0\b/)
    expect(notice.className).toMatch(/\bmin-w-0\b/)

    // 44px minimum tap target (min-h-11 / min-w-11 === 2.75rem === 44px).
    const undo = screen.getByRole('button', { name: 'Undo' })
    expect(undo.className).toMatch(/\bmin-h-11\b/)
    expect(undo.className).toMatch(/\bmin-w-11\b/)
  })
})
