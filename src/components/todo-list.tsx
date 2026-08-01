import { getTodos, type FilterType } from '@/actions/todos'
import { TodoListClient } from './todo-list-client'

const EMPTY_MESSAGES: Record<FilterType, string> = {
  all: 'No todos yet. Add one above.',
  active: 'No active todos.',
  completed: 'No completed todos.',
}

export async function TodoList({ filter = 'all' }: { filter?: FilterType }) {
  const todos = await getTodos(filter)

  // Always render the client component, even when empty — it owns the empty
  // message, the shortcut handler and the undo notice, all of which must
  // survive deleting the last todo.
  return <TodoListClient todos={todos} emptyMessage={EMPTY_MESSAGES[filter]} />
}
