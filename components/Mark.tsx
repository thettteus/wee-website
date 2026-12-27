import s from './Mark.module.css'

export type State = 'Done' | 'In progress' | 'Backlog'

/** One square, as wee's ports, in three states: checked, at work, and on the calendar. */
export const Mark = ({ state }: { state: State }) => (
  <svg className={s.mark} viewBox="0 0 28 28" data-state={state} aria-hidden="true">
    <rect x="1" y="1" width="26" height="26" rx="7.5" />
    {state === 'Done' && <path d="m8 14.6 4.2 4.2L20.2 9.6" pathLength="1" />}
    {state === 'In progress' && <rect x="1" y="1" width="26" height="26" rx="7.5" pathLength="100" />}
    {state === 'Backlog' && (
      <>
        <path d="M1 9.6h26M9 1v3.6M19 1v3.6" />
        <path d="M8.4 15h0M14 15h0M19.6 15h0M8.4 20.8h0M14 20.8h0" />
      </>
    )}
  </svg>
)
