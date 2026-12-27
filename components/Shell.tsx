'use client'

import { useEffect, useState } from 'react'
import { REPOSITORY } from '@/lib/repository'
import { Icon, Logo } from './Icon'
import s from './Shell.module.css'

const places = [
  ['examples', 'Examples'],
  ['developers', 'Developers'],
  ['control', 'Control'],
  ['local', 'Local models'],
  ['next', 'Roadmap'],
]

const docs = `${REPOSITORY}/blob/main/docs/overview.md`
/** A part of the page, also from the page for a wrong address. On the page itself it only scrolls. */
const part = (id: string) => `/#${id}`

function switchTheme() {
  const { dataset } = document.documentElement
  const now =
    dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  const next = now === 'dark' ? 'light' : 'dark'
  const change = () => {
    dataset.theme = next
    try {
      localStorage.theme = next
    } catch {
      // Private windows may refuse. The theme still changes for this visit.
    }
  }
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    dataset.switching = ''
    document.startViewTransition(change).finished.finally(() => delete dataset.switching)
  } else change()
}

export function Shell() {
  const [here, setHere] = useState('')
  // The bar is dark while what lies under it is. The page starts on a dark part.
  const [night, setNight] = useState(true)

  useEffect(() => {
    const watch = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) setHere((here) => (isIntersecting ? target.id : here === target.id ? '' : here))
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    // None of them is on the page for a wrong address.
    document.querySelectorAll(places.map(([id]) => `#${id}`).join()).forEach((el) => watch.observe(el))
    const under = new Set<Element>()
    const above = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) under[isIntersecting ? 'add' : 'delete'](target)
        setNight(under.size > 0)
      },
      { rootMargin: '-4% 0px -95% 0px' },
    )
    document.querySelectorAll('[data-night]').forEach((el) => above.observe(el))
    return () => {
      watch.disconnect()
      above.disconnect()
    }
  }, [])

  const links = places.map(([id, name]) => (
    <a key={id} href={part(id)} aria-current={here === id ? 'location' : undefined}>
      {name}
    </a>
  ))

  return (
    <header className={night ? `night ${s.bar}` : s.bar}>
      <a className={s.name} href={part('top')} aria-label="wee, back to the top">
        <Logo />
        wee
      </a>
      <nav aria-label="On this page">{links}</nav>
      <div className={s.side}>
        <button type="button" className={s.theme} aria-label="Switch theme" onClick={switchTheme}>
          <Icon name="moon" />
        </button>
        <a className={s.code} href={docs}>
          Docs
        </a>
        <a className={s.code} href={REPOSITORY}>
          <Icon name="github" />
          GitHub
        </a>
        <a className={s.get} href={part('get')}>
          <Icon name="download" />
          Get wee
        </a>
        <button type="button" className={s.more} popoverTarget="menu" aria-label="Menu">
          <Icon name="menu" />
        </button>
      </div>
      <div
        className={s.menu}
        id="menu"
        popover="auto"
        onClick={({ currentTarget }) => currentTarget.hidePopover()}
      >
        {links}
        <a href={docs}>Docs</a>
        <a href={REPOSITORY}>
          <Icon name="github" />
          GitHub
        </a>
      </div>
    </header>
  )
}
