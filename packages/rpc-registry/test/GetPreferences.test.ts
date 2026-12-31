import { expect, test } from '@jest/globals'
import * as Index from '../src/parts/Main/Main.ts'

test('renderer worker reads several preferences with one Preferences.getMany request', async () => {
  using mockRpc = Index.RendererWorker.registerMockRpc({
    'Preferences.getMany': (keys: readonly string[]) => keys.map((key) => (key === 'explorer.confirmDelete' ? false : undefined)),
  })

  await expect(Index.RendererWorker.getPreferences(['explorer.useChevrons', 'explorer.confirmDelete'])).resolves.toStrictEqual([undefined, false])

  expect(mockRpc.invocations).toStrictEqual([['Preferences.getMany', ['explorer.useChevrons', 'explorer.confirmDelete']]])
})
