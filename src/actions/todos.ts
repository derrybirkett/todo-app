'use server'

import { prisma } from '@/lib/db'
import { revalidatePath } from 'next/cache'

export type FilterType = 'all' | 'active' | 'completed'

export async function getTodos(filter: FilterType = 'all') {
  const where =
    filter === 'active'
      ? { completed: false }
      : filter === 'completed'
        ? { completed: true }
        : undefined
  return prisma.todo.findMany({
    ...(where ? { where } : {}),
    orderBy: { createdAt: 'desc' },
  })
}

export async function createTodo(formData: FormData) {
  const title = formData.get('title') as string
  if (!title?.trim()) return
  await prisma.todo.create({ data: { title: title.trim() } })
  revalidatePath('/')
}

export async function toggleTodo(id: string) {
  const todo = await prisma.todo.findUniqueOrThrow({ where: { id } })
  await prisma.todo.update({
    where: { id },
    data: { completed: !todo.completed },
  })
  revalidatePath('/')
}

export async function updateTodo(id: string, title: string) {
  const trimmed = title?.trim()
  if (!trimmed) return
  await prisma.todo.update({
    where: { id },
    data: { title: trimmed },
  })
  revalidatePath('/')
}

export async function deleteTodo(id: string) {
  await prisma.todo.delete({ where: { id } })
  revalidatePath('/')
}

// Undo for the most recent delete. The row is re-created rather than resurrected
// — preserving the original id/position is out of scope — so the restored todo
// only needs its title and completed state to come back. Arguments come from the
// client over a public POST endpoint, so validate them here too.
export async function restoreTodo(title: string, completed: boolean = false) {
  const trimmed = typeof title === 'string' ? title.trim() : ''
  if (!trimmed) return
  await prisma.todo.create({
    data: { title: trimmed, completed: completed === true },
  })
  revalidatePath('/')
}
