export type Nullable<T> = T | null | undefined

export type Dictionary<T = unknown> = Record<string, T>

export type Primitive = string | number | boolean | bigint | symbol | null | undefined

export type ApiResponse<T> = {
  code: number
  message: string
  data: T
  success?: boolean
  traceId?: string
}

export type ApiListResponse<T> = {
  code: number
  message: string
  data: {
    data: T
    pageParam: {
      pageNum: number
      pageSize: number
      limitOffset: number
      limitRows: number
    }
    totalCount: number
    totalPage: number
  }
  success: boolean
}

export type ApiListQuery<T = unknown> = {
  pageNum?: number
  pageSize?: number
} & T
