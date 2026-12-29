'use client'

import { useEffect, useState } from 'react'
import { REPOSITORY } from '@/lib/repository'
import { Icon, Logo, type IconName } from './Icon'
import s from './Shell.module.css'

type Place = [to: string, name: string, about: string, icon: IconName]

/** A part of the page, also from the page for a wrong address. On the page itself it only scrolls. */
const part = (id: string) => `/#${id}`
const file = (path: string) => `${REPOSITORY}/blob/main/${path}`

/** What opens from the bar, each with its own panel. */
const groups: { id: string; name: string; places: Place[] }[] = [
  {
    id: 'product',
    name: 'Product',
    places: [
      [part('demo'), 'Demo', 'Watch a run, and approve it', 'ai'],
      [part('examples'), 'Examples', 'What came out of real runs', 'files'],
      [part('developers'), 'Three ways to build', 'Say it, draw it or write it', 'tool'],
      [part('control'), 'Control', 'Limits, retries and approvals', 'check'],
      [part('local'), 'Local models', 'On a laptop, at $0', 'terminal'],
    ],
  },
  {
    id: 'docs',
    name: 'Docs',
    places: [
      [file('docs/overview.md'), 'Overview', 'Start here', 'docs'],
      [file('docs/cli-reference.md'), 'Command line', 'Every command of wee', 'terminal'],
      [file('docs/sdk-reference.md'), 'Library for Go', 'Workflows in your program', 'files'],
      [file('docs/self-hosted.md'), 'Docker', 'Run it in a container', 'http'],
      [file('CHANGELOG.md'), 'Changelog', 'What changed, by version', 'again'],
    ],
  },
]

const links = [
  [part('next'), 'Roadmap'],
  [part('questions'), 'Questions'],
]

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
  const mark = (to: string) => (to === here ? 'location' : undefined)

  useEffect(() => {
    const watch = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          const to = part(target.id)
          setHere((here) => (isIntersecting ? to : here === to ? '' : here))
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    // None of them is on the page for a wrong address.
    for (const [to] of [...groups[0].places, ...links]) {
      const el = document.getElementById(to.slice(2))
      if (el) watch.observe(el)
    }
    return () => watch.disconnect()
  }, [])

  const rest = links.map(([to, name]) => (
    <a key={to} href={to} aria-current={mark(to)}>
      {name}
    </a>
  ))

  return (
    <header className={s.bar}>
      <a className={s.name} href={part('top')} aria-label="wee (workflow execution engine), back to the top">
        <Logo />
        wee <span>(workflow execution engine)</span>
      </a>
      <nav aria-label="Main">
        {groups.map(({ id, name, places }) => (
          <button key={id} type="button" popoverTarget={id} data-here={places.some(([to]) => to === here)}>
            {name}
            <Icon name="down" />
          </button>
        ))}
        {rest}
      </nav>
      <div className={s.side}>
        <button type="button" className={s.theme} aria-label="Switch theme" onClick={switchTheme}>
          <Icon name="moon" />
          <Icon name="sun" />
        </button>
        <a className={s.code} href={REPOSITORY} aria-label="GitHub">
          <Icon name="github" />
        </a>
        <a className={`button ${s.get}`} data-kind="main" href={part('get')}>
          <Icon name="download" />
          Get wee
        </a>
        <button type="button" className={s.more} popoverTarget="menu" aria-label="Menu">
          <Icon name="menu" />
        </button>
      </div>
      {groups.map(({ id, places }) => (
        <div key={id} className={s.panel} id={id} popover="auto" onClick={({ currentTarget }) => currentTarget.hidePopover()}>
          {places.map(([to, name, about, icon]) => (
            <a key={to} href={to} aria-current={mark(to)}>
              <Icon name={icon} />
              <b>{name}</b>
              <small>{about}</small>
            </a>
          ))}
        </div>
      ))}
      <div className={s.menu} id="menu" popover="auto" onClick={({ currentTarget }) => currentTarget.hidePopover()}>
        {groups.map(({ id, name, places }) => (
          <div key={id} role="group" aria-label={name}>
            <p>{name}</p>
            {places.map(([to, name]) => (
              <a key={to} href={to} aria-current={mark(to)}>
                {name}
              </a>
            ))}
            {id === 'product' && rest}
          </div>
        ))}
        <a href={REPOSITORY}>
          <Icon name="github" />
          GitHub
        </a>
      </div>
    </header>
  )
}
