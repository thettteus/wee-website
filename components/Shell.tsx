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

let switched: ReturnType<typeof setTimeout>

function switchTheme() {
  const { dataset } = document.documentElement
  const now =
    dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  dataset.theme = now === 'dark' ? 'light' : 'dark'
  dataset.switching = ''
  clearTimeout(switched)
  switched = setTimeout(() => delete dataset.switching, 600)
  try {
    localStorage.theme = dataset.theme
  } catch {
    // Private windows may refuse. The theme still changes for this visit.
  }
}

export function Shell() {
  const [here, setHere] = useState('')

  useEffect(() => {
    const watch = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) setHere((here) => (isIntersecting ? target.id : here === target.id ? '' : here))
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    // None of them is on the page for a wrong address.
    document.querySelectorAll(places.map(([id]) => `#${id}`).join()).forEach((el) => watch.observe(el))
    return () => watch.disconnect()
  }, [])

  const links = places.map(([id, name]) => (
    <a key={id} href={part(id)} aria-current={here === id ? 'location' : undefined}>
      {name}
    </a>
  ))

  return (
    <header className={s.bar}>
      <a className={s.name} href={part('top')} aria-label="wee (workflow execution engine), back to the top">
        <Logo />
        wee <span>(workflow execution engine)</span>
      </a>
      <nav aria-label="On this page">{links}</nav>
      <div className={s.side}>
        <button type="button" className={s.theme} aria-label="Switch theme" onClick={switchTheme}>
          <Icon name="moon" />
          <Icon name="sun" />
        </button>
        <a className={s.code} href={docs}>
          Docs
        </a>
        <a className={s.code} href={REPOSITORY}>
          <Icon name="github" />
          GitHub
        </a>
        <a className={`button ${s.get}`} data-kind="main" href={part('get')}>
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
