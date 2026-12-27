/** Lies over a chart and reads it at the pointer, a finger or the arrow keys. */
export function Scrub({ label, max, value, text, onRead }: {
  label: string
  /** The chart runs from 0 to here, and is read at whole numbers. */
  max: number
  value: number
  /** What the chart says there. */
  text: string
  onRead: (at: number) => void
}) {
  return (
    <input
      className="scrub"
      type="range"
      min={0}
      max={max}
      value={value}
      aria-label={label}
      aria-valuetext={text}
      onChange={({ target }) => onRead(Number(target.value))}
      onPointerMove={({ currentTarget, clientX }) => {
        const { left, width } = currentTarget.getBoundingClientRect()
        onRead(Math.round(Math.min(1, Math.max(0, (clientX - left) / width)) * max))
      }}
    />
  )
}
