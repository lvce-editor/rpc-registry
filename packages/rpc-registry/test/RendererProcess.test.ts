import type { Rpc } from '@lvce-editor/rpc'
import { expect, test } from '@jest/globals'
import * as Index from '../src/parts/Main/Main.ts'
import * as RpcFactory from '../src/parts/RpcFactory/RpcFactory.ts'

test('renderer process is connected after set and disconnected after dispose', async () => {
  expect(Index.RendererProcess.isConnected()).toBe(false)

  let disposed = false
  const rpc = {
    async dispose(): Promise<void> {
      disposed = true
    },
  } as unknown as Rpc
  Index.RendererProcess.set(rpc)
  expect(Index.RendererProcess.isConnected()).toBe(true)

  await Index.RendererProcess.dispose()
  expect(Index.RendererProcess.isConnected()).toBe(false)
  expect(disposed).toBe(true)
})

test('a mock rpc does not count as connected', () => {
  const factory = RpcFactory.create(987_654)
  using mockRpc = factory.registerMockRpc({ 'Test.method': () => 1 })

  expect(factory.isConnected()).toBe(false)
  expect(mockRpc.invocations).toStrictEqual([])
})
