const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Tap the weekdays you train on. Values are 0 (Sunday) to 6. */
export default function WeekdayPicker({ value, onChange, label = 'Which days do you train?' }: { value: number[]; onChange: (v: number[]) => void; label?: string }) {
  return (
    <fieldset className="weekday-picker">
      <legend>{label}</legend>
      {NAMES.map((n, i) => (
        <button
          key={n}
          type="button"
          aria-pressed={value.includes(i)}
          className={value.includes(i) ? 'on' : undefined}
          onClick={() => onChange(value.includes(i) ? value.filter((x) => x !== i) : [...value, i].sort((a, b) => a - b))}
        >
          {n}
        </button>
      ))}
    </fieldset>
  )
}
