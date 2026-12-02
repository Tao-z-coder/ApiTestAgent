import { useSearchParams } from 'react-router-dom'

/** Shareable search/filter/page state for the cross-task directories. */
export function useDirectoryQuery() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') || ''
  const status = params.get('status') || ''
  const rawPage = Number(params.get('page'))
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1
  const update = (field: 'q' | 'status' | 'page', value: string) => {
    const next = new URLSearchParams(params)
    value ? next.set(field, value) : next.delete(field)
    if (field !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }
  return { query, status, page, setQuery: (value: string) => update('q', value),
    setStatus: (value: string) => update('status', value), setPage: (value: number) => update('page', String(value)) }
}
