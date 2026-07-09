export type Menu = {
  name: string
  icon?: string
  path: string
  children?: Menu[]
  permission?: string
}

type Data = Record<string, string | number>

export type Req = {
  params: Data
  query: Data
  pathname: string
}

export type Loader = (req: Req) => unknown

export type Meta = {
  skipAuth?: boolean
  skipPermission?: boolean
  loader?: Loader
  name?: string
  icon?: string
  permission?: string
}
