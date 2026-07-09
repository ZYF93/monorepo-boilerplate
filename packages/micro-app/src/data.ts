import type { MainData, MicroAppGlobal } from './types'

/**
 * 获取主应用基座下发的数据
 */
export function getMainData(): MainData {
  const microAppGlobal = globalThis as typeof globalThis & MicroAppGlobal

  if (microAppGlobal.__MICRO_APP_ENVIRONMENT__) {
    return microAppGlobal.microApp?.getData() ?? {}
  }
  return {
    layoutMode: 'full',
  }
}

export function isMicroAppEnvironment(): boolean {
  const microAppGlobal = globalThis as typeof globalThis & MicroAppGlobal
  return microAppGlobal.__MICRO_APP_ENVIRONMENT__ ?? false
}
