import { commits } from '@/content/picture'
import { REPOSITORY } from '@/lib/repository'
import { Icon } from './Icon'
import { Wordmark } from './Wordmark'
import s from './Footer.module.css'

const doc = (path: string) => `${REPOSITORY}/blob/main/${path}`

const groups: [title: string, links: [name: string, to: string][]][] = [
  [
    'Start',
    [
      ['Get wee', '/#get'],
      ['Documentation', doc('docs/overview.md')],
      ['Local models', doc('docs/local-models.md')],
      ['Run it with Docker', doc('docs/self-hosted.md')],
    ],
  ],
  [
    'Build',
    [
      ['Command line', doc('docs/cli-reference.md')],
      ['Library for Go', doc('docs/sdk-reference.md')],
      ['Examples', `${REPOSITORY}/tree/main/examples`],
      ['Contribute', doc('CONTRIBUTING.md')],
    ],
  ],
  [
    'Project',
    [
      ['Source code', REPOSITORY],
      ['Changelog', doc('CHANGELOG.md')],
      ['Security', doc('SECURITY.md')],
      ['Report a problem', `${REPOSITORY}/issues`],
    ],
  ],
]

/** The page ends as it begins: in the dark, with the word made of the work. */
export function Footer() {
  return (
    <footer className={`night ${s.footer}`} data-night>
      <div className={s.top}>
        <div>
          <p>Big work, wee steps.</p>
          <p>
            Free and open source, under the <a href={doc('LICENSE')}>Apache 2.0 license</a>.
          </p>
          <a className="button" href="#top">
            <Icon name="up" />
            Back to top
          </a>
        </div>
        {groups.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <p>{title}</p>
            <ul>
              {links.map(([name, to]) => (
                <li key={name}>
                  <a href={to}>{name}</a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <Wordmark commits={commits} className={s.word} />
    </footer>
  )
}
