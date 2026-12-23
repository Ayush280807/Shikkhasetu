import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from './Button'

/** Copies a text and says whether that worked. */
export function CopyButton({
  text,
  label = 'Copy',
  className = '',
}: {
  text: string
  label?: string
  className?: string
}) {
  const [result, setResult] = useState('')
  useEffect(() => {
    if (!result) return
    const timer = setTimeout(() => setResult(''), 3000)
    return () => clearTimeout(timer)
  }, [result])
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setResult('Copied')
    } catch {
      setResult('Your browser did not allow copying')
    }
  }
  const Icon = result === 'Copied' ? Check : Copy
  return (
    <Button
      variant="quiet"
      size="small"
      className={`text-sm ${className}`}
      onClick={() => void copy()}
    >
      <Icon aria-hidden="true" className="size-4" />
      <span role="status">{result || label}</span>
    </Button>
  )
}
