import { Segmented } from '@/components/ui/fields'
import { type Colours, setDisplay, type TextSize, useDisplay } from '@/lib/display'

const colours: [Colours, string][] = [
  ['device', 'Automatic'],
  ['light', 'Light'],
  ['dark', 'Dark'],
]
const sizes: [TextSize, string][] = [
  ['normal', 'Normal'],
  ['large', 'Large'],
  ['largest', 'Largest'],
]

export function DisplayFields() {
  const display = useDisplay()
  return (
    <div className="grid gap-5">
      <Segmented
        legend="Colours"
        options={colours}
        value={display.colours}
        onChange={(value) => setDisplay({ colours: value })}
      />
      <Segmented
        legend="Text size"
        options={sizes}
        value={display.text}
        onChange={(value) => setDisplay({ text: value })}
      />
      <p className="text-sm text-muted">
        Automatic follows your phone or computer. The choice is kept on this device only.
      </p>
    </div>
  )
}
