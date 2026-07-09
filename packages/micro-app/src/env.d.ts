import type React from 'react'

import type { MainData } from './types'

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'micro-app': React.HTMLAttributes<HTMLElement> & {
        name: string
        url: string
        data?: MainData
        baseroute?: string
        'router-mode'?: string
        'default-page'?: string
        disableSandbox?: boolean | string
        iframe?: boolean | string
        destroy?: boolean | string
      }
    }
  }
}
