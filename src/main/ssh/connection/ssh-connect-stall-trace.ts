import { startSpan } from '../../observability/tracer'

// Longer than a healthy connect, well short of the attempt deadline, so a hang is logged before it is cut.
export const SSH_CONNECT_STALL_REPORT_MS = 60_000

/** The step a connect attempt last entered; a hung step never ends a span of its own, so stall reports name it. */
export type SshConnectStage =
  | 'idle'
  | 'ssh-config'
  | 'transport-select'
  | 'system-ssh-probe'
  | 'host-key-sources'
  | 'ssh2-handshake'
  | 'credential-fallback'

/** Writes one trace record if `stillStalled` holds after the delay; `describe` runs then, so it reports the live step. */
export function traceSshConnectStall(
  name: string,
  stillStalled: () => boolean,
  describe: () => Record<string, unknown>,
  afterMs = SSH_CONNECT_STALL_REPORT_MS
): void {
  const startedAt = Date.now()
  const timer = setTimeout(() => {
    if (stillStalled()) {
      startSpan(name, {
        kind: 'client',
        attributes: { ...describe(), elapsedMs: Date.now() - startedAt }
      }).end()
    }
  }, afterMs)
  // A diagnostic must not hold the process open at quit.
  timer.unref?.()
}
