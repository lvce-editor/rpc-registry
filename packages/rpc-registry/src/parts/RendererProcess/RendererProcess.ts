import { RpcId } from '@lvce-editor/constants'
import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, isConnected, set } = RpcFactory.create(RpcId.RendererProcess)

export const readClipBoardText = async (): Promise<RpcResult> => {
  return await invoke('ClipBoard.readText')
}

export const readClipBoard = async (): Promise<RpcResult> => {
  return await invoke('ClipBoard.read')
}

export const writeClipBoard = async (options: unknown): Promise<void> => {
  await invoke('ClipBoard.write', options)
}
