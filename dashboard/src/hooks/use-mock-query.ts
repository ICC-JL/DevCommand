import { useCallback, useEffect, useState } from "react"

interface UseMockQueryOptions<T> {
  initialData?: T
}

export function useMockQuery<T>(
  fetcher: () => Promise<T>,
  deps: React.DependencyList = [],
  options: UseMockQueryOptions<T> = {}
) {
  const [data, setData] = useState<T | undefined>(options.initialData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const refetch = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await fetcher()
      setData(result)
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Failed to load data"))
    } finally {
      setLoading(false)
    }
  }, [fetcher])

  useEffect(() => {
    refetch()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { data, loading, error, refetch }
}

export function useMockMutation<T, Args extends unknown[]>(
  mutator: (...args: Args) => Promise<T>
) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  const mutate = useCallback(
    async (...args: Args) => {
      setLoading(true)
      setError(null)
      try {
        return await mutator(...args)
      } catch (err) {
        setError(err instanceof Error ? err : new Error("Operation failed"))
        throw err
      } finally {
        setLoading(false)
      }
    },
    [mutator]
  )

  return { mutate, loading, error }
}
