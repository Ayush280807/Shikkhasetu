import { SunMoon, X } from 'lucide-react'
import { useRef } from 'react'
import { DisplayFields } from './DisplayFields'

/** Colours and text size, within reach on every page. */
export function DisplayMenu({ className = '' }: { className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label="Colours and text size"
        title="Colours and text size"
        className={`grid size-11 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-heading ${className}`}
      >
        <SunMoon aria-hidden="true" className="size-5" />
      </button>
      <dialog
        ref={dialog}
        aria-label="Colours and text size"
        // A click beside the box closes it.
        onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
        className="m-auto w-[min(27rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface shadow-float"
      >
        <div className="p-5 text-left sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Colours and text size</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => dialog.current?.close()}
              className="-mr-2 grid size-11 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-heading"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          <DisplayFields />
        </div>
      </dialog>
    </>
  )
}
