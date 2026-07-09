import { createElement, type FC } from 'react'

import type { MainData, MicroAppProps } from './types'

const DEFAULT_CONTAINER_TOP = 56

interface BrowserLocation {
  href: string
  origin: string
  pathname: string
}

function getDefaultData(containerTop: number): MainData {
  const location = (globalThis as typeof globalThis & { location?: BrowserLocation })
    .location

  return {
    containerTop,
    layoutMode: 'normal',
    baseUrl: location?.href,
    apiBase: location?.origin,
    basePath: location?.pathname,
  }
}

export const MicroApp: FC<MicroAppProps> = ({
  name,
  url,
  data,
  className,
  baseroute,
  routerMode,
  defaultPage,
  disableSandbox,
  iframe = true,
  destroy,
}) => {
  const containerTop = data?.containerTop ?? DEFAULT_CONTAINER_TOP
  const microAppData = {
    ...getDefaultData(containerTop),
    ...data,
  }

  return createElement('micro-app', {
    name,
    className,
    url: url ?? '',
    data: microAppData,
    baseroute,
    'router-mode': routerMode,
    'default-page': defaultPage,
    disableSandbox,
    iframe,
    destroy,
  })
}
