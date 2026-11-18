/** The message of a failed `$fetch`: the server's error message, else the error's own, else `fallback`. */
export function fetchErrorMessage(err: unknown, fallback: string): string
export function fetchErrorMessage(err: unknown): string | undefined
export function fetchErrorMessage(err: unknown, fallback?: string): string | undefined {
  return (err as { data?: { message?: string } })?.data?.message
    || (err as { message?: string })?.message
    || fallback
}
