/** The message to report for a failed device command. */
export function deviceErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Device error'
}
