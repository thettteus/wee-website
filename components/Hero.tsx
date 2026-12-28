import { commits, flows } from '@/content/picture'
import { REPOSITORY, TRY } from '@/lib/repository'
import { Demo } from './Demo'
import { Icon } from './Icon'
import { Scene } from './Scene'
import s from './Hero.module.css'

/** The headline and the globe have the first screen to themselves. The app comes after it. */
export function Hero() {
  return (
    <section className={s.hero} id="top" aria-labelledby="hero-title">
      <div className={s.words}>
        <h1 id="hero-title">
          <span>Big work,</span>{' '}
          <span>
            <b>wee</b> steps.
          </span>
        </h1>
        <div>
          <p>
            Build AI workflows you can read, limit and approve. wee is open source and runs on your own
            computer, with a local model or your own key.
          </p>
          <div className={s.go}>
            <a className="button" data-kind="main" href="#get">
              <Icon name="download" />
              Get wee
            </a>
            <a className="button" href={TRY}>
              <Icon name="open" />
              Try it in the browser
            </a>
            <a className="button" data-kind="quiet" href={REPOSITORY}>
              <Icon name="github" />
              See the code
            </a>
          </div>
        </div>
        <Scene commits={commits} flows={flows} />
      </div>
      <Demo />
    </section>
  )
}
