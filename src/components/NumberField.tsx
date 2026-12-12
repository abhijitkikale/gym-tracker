import { useEffect, useState } from 'react'

/** A whole-number box that can be cleared and retyped. It reports a value only when it is a valid number in range. */
export default function NumberField({ value, min, max, onCommit, label }: { value: number; min: number; max: number; onCommit: (n: number) => void; label: string }) {
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])
  return (
    <input
      inputMode="numeric"
      aria-label={label}
      value={text}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const t = e.target.value.replace(/[^0-9]/g, '')
        setText(t)
        const n = Number(t)
        if (t !== '' && n >= min && n <= max) onCommit(n)
      }}
      onBlur={() => setText(String(value))}
    />
  )
}
