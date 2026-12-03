import { RpcId } from '@lvce-editor/constants'
import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, registerMockRpc, set } = RpcFactory.create(RpcId.SearchProcess)

// TODO add tests for this
export const search = async (options: unknown): Promise<RpcResult> => {
  const result = await invoke('TextSearch.search', options)
  return result
}

export const searchIncremental = async (options: unknown): Promise<RpcResult> => {
  return invoke('TextSearch.searchIncremental', options)
}

export const getIncrementalResults = async (searchId: string, minLineY: number, maxLineY: number): Promise<RpcResult> => {
  return invoke('TextSearch.getIncrementalResults', searchId, minLineY, maxLineY)
}
