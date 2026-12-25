import { ChevronDown, Eye, EyeOff } from 'lucide-react'
import { type ComponentProps, type ReactNode, useId, useState } from 'react'

export const box =
  'w-full rounded-lg border border-edge bg-well px-3.5 text-heading transition-colors placeholder:text-muted hover:border-muted focus-visible:border-accent focus-visible:outline-offset-0 disabled:bg-raised disabled:text-muted'

export type Common = { label: string; hint?: ReactNode; className?: string }

export function Labelled({
  id,
  label,
  hint,
  className = '',
  tool,
  children,
}: Common & { id: string; tool?: ReactNode; children: ReactNode }) {
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-end justify-between gap-3">
        <label htmlFor={id} className="font-semibold text-heading">
          {label}
        </label>
        {tool}
      </div>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}

export function TextField({ label, hint, className, ...input }: Common & ComponentProps<'input'>) {
  const id = useId()
  return (
    <Labelled {...{ id, label, hint, className }}>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`${box} h-12`}
        {...input}
      />
    </Labelled>
  )
}

/** A password box with a button that shows what was typed. The `tool` stands above it. */
export function PasswordField({
  label,
  hint,
  className,
  tool,
  ...input
}: Common & ComponentProps<'input'> & { tool?: ReactNode }) {
  const id = useId()
  const [shown, setShown] = useState(false)
  const [capitals, setCapitals] = useState(false)
  const Icon = shown ? EyeOff : Eye
  return (
    <Labelled {...{ id, label, hint, className, tool }}>
      <div className="relative">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          aria-describedby={hint ? `${id}-hint` : undefined}
          autoCapitalize="none"
          spellCheck={false}
          onKeyUp={(event) => setCapitals(event.getModifierState('CapsLock'))}
          onBlur={() => setCapitals(false)}
          className={`${box} h-12 pr-13`}
          {...input}
        />
        <button
          type="button"
          aria-label={shown ? 'Hide password' : 'Show password'}
          aria-controls={id}
          onClick={() => setShown(!shown)}
          className="absolute inset-y-0 right-0 grid w-12 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:text-heading"
        >
          <Icon aria-hidden="true" className="size-5" />
        </button>
      </div>
      <p role="status" className="text-sm font-semibold text-sun-ink not-empty:mt-1.5">
        {capitals && 'Caps Lock is on.'}
      </p>
    </Labelled>
  )
}

/** The `tool` stands above the field and gets its id, for example a microphone. */
export function TextArea({
  label,
  hint,
  className,
  tool,
  ...area
}: Common & ComponentProps<'textarea'> & { tool?: (field: string) => ReactNode }) {
  const id = useId()
  return (
    <Labelled {...{ id, label, hint, className }} tool={tool?.(id)}>
      <textarea
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        rows={4}
        className={`${box} py-3`}
        {...area}
      />
    </Labelled>
  )
}

type Option = readonly [value: string, text: string]
export type OptionGroup = { group: string; options: readonly Option[] }

export function Select({
  label,
  hint,
  className,
  options,
  ...select
}: Common & ComponentProps<'select'> & { options: readonly (Option | OptionGroup)[] }) {
  const id = useId()
  const show = ([value, text]: Option) => (
    <option key={value} value={value}>
      {text}
    </option>
  )
  return (
    <Labelled {...{ id, label, hint, className }}>
      <div className="relative">
        <select
          id={id}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`${box} h-12 cursor-pointer appearance-none truncate pr-10`}
          {...select}
        >
          {options.map((item) =>
            'group' in item ? (
              <optgroup key={item.group} label={item.group}>
                {item.options.map(show)}
              </optgroup>
            ) : (
              show(item)
            ),
          )}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-muted"
        />
      </div>
    </Labelled>
  )
}

/** A checkbox or radio button with a large touch area. */
export function Choice({
  children,
  type = 'checkbox',
  className = '',
  ...input
}: ComponentProps<'input'> & { type?: 'checkbox' | 'radio' }) {
  return (
    <label
      className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border border-line bg-well px-4 py-3 transition-colors hover:border-edge has-checked:border-accent has-checked:bg-accent-soft has-checked:text-heading has-focus-visible:border-accent has-disabled:cursor-default ${className}`}
    >
      <input type={type} className="mt-0.5 tick size-5 shrink-0 cursor-pointer" {...input} />
      <span className="min-w-0 flex-1">{children}</span>
    </label>
  )
}

/** Groups related choices under one question, for screen readers as well as visually. */
export function ChoiceGroup({
  legend,
  children,
  hint,
}: {
  legend: string
  children: ReactNode
  hint?: string
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold text-heading">{legend}</legend>
      {hint && <p className="mb-2 text-sm text-muted">{hint}</p>}
      {children}
    </fieldset>
  )
}

/** A few short options side by side, of which one is always chosen. */
export function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
  disabled,
  className = '',
}: {
  legend: string
  options: readonly (readonly [value: T, text: string])[]
  value: T
  onChange: (value: T) => void
  disabled?: boolean
  className?: string
}) {
  const name = useId()
  return (
    <fieldset disabled={disabled} className={`min-w-0 ${className}`}>
      <legend className="mb-1.5 font-semibold text-heading">{legend}</legend>
      <div className="flex h-12 gap-1 rounded-lg border border-edge bg-well p-1">
        {options.map(([key, text]) => (
          <label
            key={key}
            className="relative flex flex-1 cursor-pointer items-center justify-center rounded-md px-2.5 font-semibold whitespace-nowrap text-muted transition-colors hover:text-heading has-checked:bg-raised has-checked:text-heading has-focus-visible:outline-3 has-focus-visible:outline-accent has-disabled:cursor-default sm:px-4"
          >
            <input
              type="radio"
              name={name}
              checked={key === value}
              onChange={() => onChange(key)}
              className="absolute inset-0 cursor-pointer appearance-none rounded-md outline-none disabled:cursor-default"
            />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
