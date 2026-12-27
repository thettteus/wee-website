import Link from 'next/link'
import { Footer } from '@/components/Footer'
import s from './not-found.module.css'

/** For a wrong address. The menu and the footer lead to the rest. */
export default function NotFound() {
  return (
    <div className={`night ${s.lost}`} data-night>
      <section>
        <h1>Nothing at this address.</h1>
        <p className="lede">The link may be old, or have a typo.</p>
        <Link className="button" data-kind="main" href="/">
          Go to wee
        </Link>
      </section>
      <Footer />
    </div>
  )
}
