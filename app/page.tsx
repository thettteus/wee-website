import { readFileSync } from 'node:fs'
import { draft } from '@/content/draft'
import { Control } from '@/components/Control'
import { Developers } from '@/components/Developers'
import { Examples } from '@/components/Examples'
import { Footer } from '@/components/Footer'
import { Get } from '@/components/Get'
import { Hero } from '@/components/Hero'
import { Local } from '@/components/Local'
import { Next } from '@/components/Next'
import { Questions } from '@/components/Questions'

const instructions = readFileSync('public/install.md', 'utf8')

export default function Page() {
  return (
    <>
      <Hero />
      <Examples />
      <Developers draft={draft} />
      <Control />
      <Local />
      <Next />
      <Questions />
      <Get instructions={instructions} />
      <Footer />
    </>
  )
}
