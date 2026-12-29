/** The road of the bridge. It closes every picture at the bottom, and it begins every footer. */
export const Road = ({ className = '' }: { className?: string }) => (
  <div
    aria-hidden="true"
    className={`relative h-6 border-t-4 border-paper bg-[#0a2338] ${className}`}
  >
    <i className="absolute inset-x-0 top-2 h-0.75 bg-[repeating-linear-gradient(90deg,var(--color-sun)_0_1.75rem,transparent_0_3.5rem)]" />
  </div>
)
