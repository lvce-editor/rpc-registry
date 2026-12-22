import { afterEach, expect, jest, test } from '@jest/globals'
import { PlainMessagePortRpc } from '@lvce-editor/rpc'
import * as Index from '../src/parts/Main/Main.ts'

const { CacheWorker, MainAreaWorker, RendererWorker, TextMeasurementWorker } = Index

const connections: Awaited<ReturnType<typeof PlainMessagePortRpc.create>>[] = []

const connect = async (port: MessagePort): Promise<void> => {
  const rpc = await PlainMessagePortRpc.create({
    commandMap: {
      'Cache.getCacheStorageItem': (): null => null,
      'MainArea.hasOpenTextEditor': (): boolean => true,
      'TextMeasurement.measureTextWidths': (): readonly number[] => [24],
    },
    messagePort: port,
  })
  connections.push(rpc)
}

const failOnce = (message: string): jest.Mock<(port: MessagePort) => Promise<void>> => {
  return jest.fn(connect).mockImplementationOnce(async (port: MessagePort) => {
    port.close()
    throw new Error(message)
  })
}

afterEach(async () => {
  await Promise.all(connections.map((rpc) => rpc.dispose()))
  connections.length = 0
})

test('cache worker connects lazily and shares the first connection', async () => {
  await RendererWorker.initializeCacheWorker()
  using renderer = RendererWorker.registerMockRpc({
    'SendMessagePortToExtensionHostWorker.sendMessagePortToCacheWorker': connect,
  })
  expect(renderer.invocations).toStrictEqual([])
  await expect(
    Promise.all([CacheWorker.getCacheStorageItem('/key', 'measurements'), CacheWorker.getCacheStorageItem('/other', 'measurements')]),
  ).resolves.toStrictEqual([null, null])
  expect(renderer.invocations).toHaveLength(1)
  await CacheWorker.dispose()
})

test('cache worker retries after a failed shared handoff', async () => {
  await RendererWorker.initializeCacheWorker()
  const send = failOnce('Cache worker unavailable')
  using renderer = RendererWorker.registerMockRpc({
    'SendMessagePortToExtensionHostWorker.sendMessagePortToCacheWorker': send,
  })
  const results = await Promise.allSettled([
    CacheWorker.getCacheStorageItem('/key', 'measurements'),
    CacheWorker.getCacheStorageItem('/other', 'measurements'),
  ])
  expect(results).toStrictEqual([
    { reason: expect.objectContaining({ message: expect.stringContaining('Cache worker unavailable') }), status: 'rejected' },
    { reason: expect.objectContaining({ message: expect.stringContaining('Cache worker unavailable') }), status: 'rejected' },
  ])
  expect(send).toHaveBeenCalledTimes(1)
  await expect(CacheWorker.getCacheStorageItem('/key', 'measurements')).resolves.toBeNull()
  expect(send).toHaveBeenCalledTimes(2)
  expect(renderer.invocations).toHaveLength(2)
  await CacheWorker.dispose()
})

test('text measurement worker retries after a failed handoff', async () => {
  await RendererWorker.initializeTextMeasurementWorker()
  const send = failOnce('Text measurement worker unavailable')
  using renderer = RendererWorker.registerMockRpc({
    'SendMessagePortToExtensionHostWorker.sendMessagePortToTextMeasurementWorker': send,
  })
  await expect(TextMeasurementWorker.invoke('TextMeasurement.measureTextWidths', ['foo'])).rejects.toThrow('Text measurement worker unavailable')
  await expect(TextMeasurementWorker.invoke('TextMeasurement.measureTextWidths', ['bar'])).resolves.toStrictEqual([24])
  expect(send).toHaveBeenCalledTimes(2)
  expect(renderer.invocations).toHaveLength(2)
  await TextMeasurementWorker.dispose()
})

test('main area worker retries after a failed handoff', async () => {
  await RendererWorker.initializeMainAreaWorkerForWorker()
  const send = failOnce('Main area worker unavailable')
  using renderer = RendererWorker.registerMockRpc({
    'SendMessagePortToExtensionHostWorker.sendMessagePortToMainAreaWorker': send,
  })
  await expect(MainAreaWorker.invoke('MainArea.hasOpenTextEditor', 1)).rejects.toThrow('Main area worker unavailable')
  await expect(MainAreaWorker.invoke('MainArea.hasOpenTextEditor', 1)).resolves.toBe(true)
  expect(send).toHaveBeenCalledTimes(2)
  expect(renderer.invocations).toHaveLength(2)
  await MainAreaWorker.dispose()
})
