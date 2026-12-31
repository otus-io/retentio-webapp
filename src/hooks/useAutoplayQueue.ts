import { useState } from 'react'

/** Gives `items` their turn one after another, starting over whenever they or `key` change, or `active` goes off. */
export function useAutoplayQueue(items: number[], active: boolean, key = '') {
  const [next, setNext] = useState(0)
  const signature = `${key}:${items.join()}`
  const [queued, setQueued] = useState(signature)
  if (queued !== signature || (!active && next !== 0)) {
    setQueued(signature)
    setNext(0)
  }
  return {
    turn: active ? items[next] : undefined,
    done: (item: number) => setNext((n) => (items[n] === item ? n + 1 : n)),
  }
}
