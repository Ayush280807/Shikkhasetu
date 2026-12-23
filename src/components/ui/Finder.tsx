import { ChevronDown } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { box, type Common, Labelled } from './fields'

export type FinderOption = {
  id: string
  name: string
  note?: string
  group?: string
  /** Stays in the list whatever is typed, such as "My college is not in the list". */
  always?: boolean
}
const MOST = 60

/** Entries that contain every typed word. Those that begin with the text come first. */
export function findIn<T extends Pick<FinderOption, 'name' | 'note' | 'always'>>(
  options: T[],
  typed: string,
) {
  const text = typed.trim().toLowerCase()
  if (!text) return options
  const words = text.split(/\s+/)
  const found = options.filter(
    ({ name, note = '', always }) =>
      always || words.every((word) => `${name} ${note}`.toLowerCase().includes(word)),
  )
  const rank = ({ name, always }: T) => (always ? 2 : Number(!name.toLowerCase().startsWith(text)))
  return found.sort((a, b) => rank(a) - rank(b))
}

/** A field for a long list. Typing makes the list shorter, and one entry has to be chosen. */
export function Finder({
  label,
  hint,
  className,
  options,
  value,
  onChange,
  disabled,
  required,
  placeholder = 'Type to search',
}: Common & {
  options: FinderOption[]
  /** The id of the chosen entry, or an empty string. */
  value: string
  onChange: (id: string) => void
  disabled?: boolean
  required?: boolean
  placeholder?: string
}) {
  const id = useId()
  const list = useRef<HTMLUListElement>(null)
  // Null while nobody types. Then the field shows the entry that was chosen.
  const [typed, setTyped] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const chosen = options.find((option) => option.id === value)
  const found = findIn(options, typed ?? '')
  const shown = found.slice(0, MOST)

  function close() {
    setOpen(false)
    setTyped(null)
  }
  function choose(option: FinderOption | undefined) {
    if (!option) return
    close()
    if (option.id !== value) onChange(option.id)
  }
  function move(next: number) {
    if (!open) return setOpen(true)
    const index = (next + shown.length) % shown.length
    setActive(index)
    list.current?.querySelector(`[id="${id}-${index}"]`)?.scrollIntoView({ block: 'nearest' })
  }
  function show() {
    setOpen(true)
    setActive(
      Math.max(
        shown.findIndex((option) => option.id === value),
        0,
      ),
    )
  }

  return (
    <Labelled {...{ id, label, hint, className }}>
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && shown.length ? `${id}-${active}` : undefined}
          aria-describedby={hint ? `${id}-hint` : undefined}
          autoComplete="off"
          spellCheck={false}
          maxLength={100}
          disabled={disabled}
          required={required}
          placeholder={placeholder}
          value={typed ?? chosen?.name ?? ''}
          className={`${box} h-12 truncate pr-10`}
          onFocus={(event) => {
            event.target.select()
            show()
          }}
          onClick={() => !open && show()}
          onBlur={() => {
            const same = typed?.trim().toLowerCase()
            choose(same ? options.find((o) => o.name.toLowerCase() === same) : undefined)
            close()
          }}
          onChange={(event) => {
            setTyped(event.target.value)
            setOpen(true)
            setActive(0)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') move(active + 1)
            else if (event.key === 'ArrowUp') move(active - 1)
            else if (event.key === 'Enter' && open) choose(shown[active])
            else if (event.key === 'Escape' && open) close()
            else return
            event.preventDefault()
          }}
        />
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-muted"
        />
        {open && (
          <div className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-lg border border-edge bg-surface shadow-float">
            <ul
              ref={list}
              id={`${id}-list`}
              role="listbox"
              aria-label={label}
              className="max-h-72 overflow-y-auto overscroll-contain p-1.5"
              // The field keeps the focus, so a tap on an entry is not taken for leaving it.
              onMouseDown={(event) => event.preventDefault()}
            >
              {shown.map((option, index) => (
                <li key={option.id} role="presentation">
                  {option.group && option.group !== shown[index - 1]?.group && (
                    <p
                      aria-hidden="true"
                      className="px-3 pt-3 pb-1 text-sm font-semibold text-muted"
                    >
                      {option.group}
                    </p>
                  )}
                  <div
                    id={`${id}-${index}`}
                    role="option"
                    aria-selected={option.id === value}
                    onClick={() => choose(option)}
                    className={`cursor-pointer rounded-md px-3 py-2.5 ${index === active ? 'bg-accent-soft' : 'hover:bg-raised'}`}
                  >
                    <span className="block text-heading">{option.name}</span>
                    {option.note && <span className="block text-sm text-muted">{option.note}</span>}
                  </div>
                </li>
              ))}
            </ul>
            {(found.length > MOST || !shown.length) && (
              <p role="status" className="border-t border-line px-4 py-2.5 text-sm text-muted">
                {shown.length
                  ? `${found.length - MOST} more. Type another word to find yours.`
                  : 'Nothing matches. Try one word of the name.'}
              </p>
            )}
          </div>
        )}
      </div>
    </Labelled>
  )
}
