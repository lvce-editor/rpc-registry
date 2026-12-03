import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, registerMockRpc, set } = RpcFactory.create(6007)

export interface MessageMathBlockNode {
  readonly text: string
  readonly type: 'math-block'
}

export interface MessageMathInlineNode {
  readonly displayMode: boolean
  readonly text: string
  readonly type: 'math-inline'
}

export const getMathBlockDom = async (node: MessageMathBlockNode): Promise<RpcResult> => {
  return invoke('ChatMath.getMathBlockDom', node)
}

export const getMathInlineDom = async (node: MessageMathInlineNode): Promise<RpcResult> => {
  return invoke('ChatMath.getMathInlineDom', node)
}
