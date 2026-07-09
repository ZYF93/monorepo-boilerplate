export interface MainData {
  /**
   * 顶栏高度
   */
  containerTop?: number
  basePath?: string
  baseUrl?: string
  /**
   * 接口地址
   */
  apiBase?: string
  /**
   * 微应用的布局模式: normal-正常布局(不显示Header)，content-内容布局(只显示布局Content)，full-默认全屏布局, full-content-相比normal不显示aside
   */
  layoutMode?: 'normal' | 'content' | 'full' | 'full-content'
}

export type MicroAppBooleanAttribute = boolean | string

export interface MicroAppProps {
  name: string
  url?: string
  data?: MainData
  className?: string
  baseroute?: string
  routerMode?: string
  defaultPage?: string
  disableSandbox?: MicroAppBooleanAttribute
  iframe?: MicroAppBooleanAttribute
  destroy?: MicroAppBooleanAttribute
}

export interface MicroAppGlobal {
  __MICRO_APP_ENVIRONMENT__?: boolean
  microApp?: {
    getData: () => MainData
  }
}
