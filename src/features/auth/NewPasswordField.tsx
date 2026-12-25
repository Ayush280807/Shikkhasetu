import { Circle, CircleCheck } from 'lucide-react'
import { type ComponentProps, useState } from 'react'
import { PasswordField } from '@/components/ui/fields'
import { passwordParts } from './password'

/** For choosing a password. Shows while typing which rules are still open. */
export function NewPasswordField(props: ComponentProps<typeof PasswordField>) {
  const [typed, setTyped] = useState('')
  return (
    <PasswordField
      autoComplete="new-password"
      required
      minLength={10}
      maxLength={72}
      onChange={(event) => setTyped(event.currentTarget.value)}
      hint={
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          {passwordParts.map(({ text, isIn }) => {
            const done = isIn(typed)
            const Icon = done ? CircleCheck : Circle
            return (
              <span
                key={text}
                className={`inline-flex items-center gap-1.5 ${done ? 'font-semibold text-leaf' : ''}`}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                {text}
                {done && <span className="sr-only">, done</span>}
              </span>
            )
          })}
        </span>
      }
      {...props}
    />
  )
}
