import { traceSshConnectStall } from '../../ssh/connection/ssh-connect-stall-trace'
import { connectionManager } from './ssh-ipc-context'

export type SshConnectFlowStage =
  | 'removal-hold-check'
  | 'replace-transport'
  | 'decide-host-server'
  | 'legacy-relay-bridge'

// Keyed by target, bounded by the target count; each connect overwrites its own entry.
const lastStageByTarget = new Map<string, SshConnectFlowStage>()

export function noteSshConnectFlowStage(targetId: string, stage: SshConnectFlowStage): void {
  lastStageByTarget.set(targetId, stage)
}

/**
 * Logs `ssh.connect-flow.stalled` once if `pending` is still unsettled after the report delay,
 * so a connect that a second request joins and waits on shows the step it is stuck in.
 */
export function watchSshConnectFlowStall<T>(
  targetId: string,
  waitingOn: 'lifecycle-wait' | 'connect',
  pending: Promise<T>
): Promise<T> {
  let settled = false
  const markSettled = (): void => {
    settled = true
  }
  pending.then(markSettled, markSettled)
  traceSshConnectStall(
    'ssh.connect-flow.stalled',
    () => !settled,
    () => ({
      targetId,
      waitingOn,
      stage: waitingOn === 'connect' ? (lastStageByTarget.get(targetId) ?? 'admitted') : waitingOn,
      connectionStatus: connectionManager?.getState(targetId)?.status ?? 'none'
    })
  )
  return pending
}
