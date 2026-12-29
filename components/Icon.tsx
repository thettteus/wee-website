// The app's own icons (ui/src/components/StepIcon.tsx, Icon.tsx, Dock.tsx, RunMark.tsx).
export const paths = {
  files: 'M4 2.5h5l3 3v8H4zM9 2.5v3h3',
  terminal: 'M2.5 3h11v10h-11zM5 6.5 7 8 5 9.5M8.5 10h2.5',
  http: 'M8 2.25a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5zM2.5 8h11M8 2.25c3.2 3.6 3.2 7.9 0 11.5M8 2.25c-3.2 3.6-3.2 7.9 0 11.5',
  tool: 'M2.5 5h6m3 0h2m-11 6h2m3 0h6M10 3.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM6 9.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
  check: 'm3 8.5 3.2 3.2L13 4.8',
  close: 'm4 4 8 8M12 4l-8 8',
  up: 'M8 13V3.5M3.8 7.5 8 3.3l4.2 4.2',
  down: 'm4 6.2 4 4 4-4',
  plus: 'M8 3.5v9M3.5 8h9',
  copy: 'M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3',
  docs: 'M8 4.5C6.5 3.3 4.5 3 2.5 3v9c2 0 4 .3 5.5 1.5C9.5 12.3 11.5 12 13.5 12V3c-2 0-4 .3-5.5 1.5zm0 0v9',
  download: 'M8 2.5v7.7M4.8 7 8 10.2 11.2 7M3 13.5h10',
  open: 'M9.5 3H13v3.5M13 3 7.5 8.5M11.5 9.5V13H3V4.5h3.5',
  expand: 'M9.5 2.5h4v4M13.5 2.5 9.5 6.5M6.5 13.5h-4v-4M2.5 13.5l4-4',
  again: 'M13 8a5 5 0 1 1-1.5-3.6M13 2.3v3h-3',
  menu: 'M2.5 5.5h11M2.5 10.5h11',
  person: 'M8 3a2.3 2.3 0 1 0 0 4.6A2.3 2.3 0 0 0 8 3zM3.7 13c.5-2.5 2.2-3.6 4.3-3.6s3.8 1.1 4.3 3.6',
  limit: 'M8 4.2v4.4M8 11.4v.1',
  moon: 'M12.3 10.4A5.1 5.1 0 0 1 5.6 3.7a5.6 5.6 0 1 0 6.7 6.7Z',
  sun: 'M8 5.1a2.9 2.9 0 1 0 0 5.8 2.9 2.9 0 0 0 0-5.8zM8 1.4v1.2M8 13.4v1.2M1.4 8h1.2M13.4 8h1.2M3.3 3.3l.9.9M11.8 11.8l.9.9M12.7 3.3l-.9.9M4.2 11.8l-.9.9',
}

export const AI =
  'M7 1.5 8.6 6 13 7.5 8.6 9 7 13.5 5.4 9 1 7.5 5.4 6zM13 10.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z'

/** These are filled. The others are lines. */
const marks = {
  ai: AI,
  // GitHub's own, from Octicons (MIT).
  github:
    'M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656',
}

export type IconName = keyof typeof paths | keyof typeof marks

export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      {name === 'ai' || name === 'github' ? (
        <path fill="currentColor" d={marks[name]} />
      ) : (
        <path
          d={paths[name]}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  )
}

/** The w of the headlines (Funnel Display, weight 600), in the colors of an AI step. The same drawing is in app/icon.svg. */
export function Logo() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8.5" fill="var(--color-ai)" />
      <path d="M9.53 22.27 5.5 9.73H8.7L11.33 18.41H11.43L14.52 9.73H17.52L20.61 18.41H20.71L23.35 9.73H26.5L22.49 22.27H19.14L16.04 13.76H15.96L12.88 22.27Z" fill="var(--color-ai-contrast)" />
    </svg>
  )
}
