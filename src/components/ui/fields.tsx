import { Eye, EyeOff } from 'lucide-react'
import { type ComponentProps, type ReactNode, useId, useState } from 'react'

const box =
  'w-full rounded-lg border border-slate/40 bg-white px-3.5 text-ink placeholder:text-slate/80 focus-visible:outline-offset-0 disabled:bg-mist disabled:text-slate'

type Common = { label: string; hint?: ReactNode; className?: string }

function Labelled({
  id,
  label,
  hint,
  className = '',
  children,
}: Common & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold text-navy">
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-slate">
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

/** A password box with a button that shows what was typed. */
export function PasswordField({
  label,
  hint,
  className,
  ...input
}: Common & ComponentProps<'input'>) {
  const id = useId()
  const [shown, setShown] = useState(false)
  const Icon = shown ? EyeOff : Eye
  return (
    <Labelled {...{ id, label, hint, className }}>
      <div className="relative">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          aria-describedby={hint ? `${id}-hint` : undefined}
          autoCapitalize="none"
          spellCheck={false}
          className={`${box} h-12 pr-13`}
          {...input}
        />
        <button
          type="button"
          aria-label={shown ? 'Hide password' : 'Show password'}
          aria-controls={id}
          onClick={() => setShown(!shown)}
          className="absolute inset-y-0 right-0 grid w-12 cursor-pointer place-items-center rounded-lg text-slate hover:text-navy"
        >
          <Icon aria-hidden="true" className="size-5" />
        </button>
      </div>
    </Labelled>
  )
}

export function TextArea({ label, hint, className, ...area }: Common & ComponentProps<'textarea'>) {
  const id = useId()
  return (
    <Labelled {...{ id, label, hint, className }}>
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
      <select
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`${box} h-12`}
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
      className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border border-line bg-white px-4 py-3 has-checked:border-teal has-checked:bg-teal-soft has-disabled:cursor-default ${className}`}
    >
      <input type={type} className="mt-0.5 size-5 shrink-0 accent-teal-deep" {...input} />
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
      <legend className="mb-1.5 font-semibold text-navy">{legend}</legend>
      {hint && <p className="mb-2 text-sm text-slate">{hint}</p>}
      {children}
    </fieldset>
  )
}
