import { useEffect, useState, type RefObject } from 'react'

/** Whether a thing has come well into the window: what it has to show starts then, and not before. */
export function useSeen(thing: RefObject<HTMLElement | null>) {
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const watch = new IntersectionObserver(
      ([{ isIntersecting }]) => {
        if (!isIntersecting) return
        setSeen(true)
        watch.disconnect()
      },
      { rootMargin: '0px 0px -40%' },
    )
    watch.observe(thing.current!)
    return () => watch.disconnect()
  }, [thing])
  return seen
}
