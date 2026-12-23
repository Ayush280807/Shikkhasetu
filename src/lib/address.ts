import { useSearchParams } from 'react-router'

/** The filters and page number of a list, kept in the address. Going back shows the same list. */
export function useAddress() {
  const [params, setParams] = useSearchParams()
  const get = (name: string) => params.get(name) ?? ''

  function change(values: Record<string, string>, stay: boolean) {
    const next = new URLSearchParams(params)
    // Another filter gives another list, which starts at its first page.
    next.delete('page')
    for (const [name, value] of Object.entries(values)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    setParams(next, { replace: true, preventScrollReset: stay })
  }
  return {
    get,
    set: (values: Record<string, string>) => change(values, true),
    page: Math.max(Math.trunc(Number(get('page'))) || 1, 1) - 1,
    setPage: (page: number) => change({ page: page ? String(page + 1) : '' }, false),
  }
}
