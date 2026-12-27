const pieces =
  /(\/\/.*|# .*|"[^"]*"|`[^`]*`|\$\{[^}]*\}|\b(?:import|from|type|export|async|function|const|await|return|true|map|any)\b(?!:)|\b\d[\d_.]*\b)/

const kind = (piece: string) =>
  /^(\/\/|# )/.test(piece) ? 'note' : /^["`$]/.test(piece) ? 'text' : /^\d/.test(piece) ? 'number' : 'word'

/** Source text, with its strings, numbers, words and notes in their colors. */
export const Code = ({ children }: { children: string }) =>
  children.split(pieces).map((piece, i) =>
    i % 2 ? (
      <span key={i} data-code={kind(piece)}>
        {piece}
      </span>
    ) : (
      piece
    ),
  )

/** A line of YAML, which has its names in color too. */
export function Yaml({ children }: { children: string }) {
  const [, name, rest] = children.match(/^(\s*(?:- )?[\w-]+(?=:))?(.*)$/)!
  return (
    <>
      <span data-code="word">{name}</span>
      <Code>{rest}</Code>
    </>
  )
}
