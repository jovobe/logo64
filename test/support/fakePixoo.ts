import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

/** A `divoom_api` request body as the device received it, e.g. `{ Command: 'Channel/SetIndex', SelectIndex: 0 }`. */
export interface DeviceCommand {
  Command: string
  [field: string]: unknown
}

export interface FailOptions {
  /** Non-zero `ReturnCode` to answer with. Default 1. */
  returnCode?: number
  /** `ReturnMessage` to answer with. Default `Fake failure: <command>`. */
  message?: string
}

export interface FakePixoo {
  /** `127.0.0.1:<port>`: assign to `process.env.PIXOO_IP` before `setup()`. */
  readonly address: string
  /** Every command received since the last `reset()`, in arrival order (failed ones included). */
  readonly commands: readonly DeviceCommand[]
  /** Just the `Command` names of `commands`, in order. */
  commandNames(): string[]
  /** Answer every later `command` with a non-zero `ReturnCode` until `reset()`. Still recorded. */
  failOn(command: string, options?: FailOptions): void
  /** Forget recorded commands and configured failures. Call in `beforeEach`. */
  reset(): void
  close(): Promise<void>
}

/**
 * A stand-in Pixoo64 for e2e tests: an HTTP server answering `POST /divoom_api`
 * that records what the server under test sent it.
 *
 * Start it at module top level, before `setup()`, so the spawned Nuxt server
 * inherits `PIXOO_IP`:
 *
 *   const pixoo = await startFakePixoo()
 *   process.env.PIXOO_IP = pixoo.address
 *   afterAll(() => pixoo.close())
 */
export async function startFakePixoo(): Promise<FakePixoo> {
  const commands: DeviceCommand[] = []
  const failures = new Map<string, Required<FailOptions>>()

  const server = createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/divoom_api') {
      res.writeHead(404)
      res.end()
      return
    }
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf-8')) as DeviceCommand
      commands.push(body)
      const failure = failures.get(body.Command)
      const reply = failure
        ? { ReturnCode: failure.returnCode, ReturnMessage: failure.message }
        : { ReturnCode: 0, ReturnMessage: '' }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(reply))
    })
  })

  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo

  return {
    address: `127.0.0.1:${port}`,
    commands,
    commandNames: () => commands.map(c => c.Command),
    failOn(command, options = {}) {
      failures.set(command, {
        returnCode: options.returnCode ?? 1,
        message: options.message ?? `Fake failure: ${command}`
      })
    },
    reset() {
      commands.length = 0
      failures.clear()
    },
    close: () => new Promise<void>((resolve, reject) => server.close(err => (err ? reject(err) : resolve())))
  }
}
