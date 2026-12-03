import { RpcId } from '@lvce-editor/constants'
import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, registerMockRpc, set } = RpcFactory.create(RpcId.IconThemeWorker)

export const getIcons = async (iconRequests: readonly unknown[]): Promise<readonly RpcResult[]> => {
  return invoke('IconTheme.getIcons', iconRequests)
}
