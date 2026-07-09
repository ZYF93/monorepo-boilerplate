# @bc/router

文件路由插件和路由基础组件包。插件扫描应用的 `src/pages`，生成 React Router `routes` 和菜单树 `menu`，并在运行时统一处理页面标题、登录检查、权限检查和错误上报。

## 常用命令

在仓库根目录执行：

```bash
vp install
vp run @bc/router#test
vp run @bc/router#build
```

也可以进入 `packages/router` 后执行：

```bash
vp run test
vp run build
vp run dev
```

仓库级验证使用：

```bash
vp check
vp run -r test
vp run -r build
```

## 使用方式

在应用的 `vite.config.ts` 中引入插件：

```ts
import config from '@bc/config/vite.react'
import router from '@bc/router'
import { defineConfig, mergeConfig } from 'vite-plus'

export default mergeConfig(
  config,
  defineConfig({
    plugins: [router()],
  }),
)
```

如果应用需要把权限路径与浏览器路径区分开，可以配置权限路径前缀。该前缀只影响 `system.checkPermission(permission)`、`virtual:bc-router` 的 `menu.permission` 和构建产物 `root.json`，不会改变实际浏览器路由路径和 `routePaths` 类型。

```ts
router({ permissionPathPrefix: '/bc-app' })
```

例如浏览器路径 `/order-detail` 对应的权限路径会生成为 `/bc-app/order-detail`。

在应用入口中从虚拟模块读取路由和菜单：

```ts
import { menu, routes } from 'virtual:bc-router'
```

如果 TypeScript 无法识别虚拟模块，在应用声明文件中引入类型：

```ts
/// <reference types="@bc/router/env" />
```

路由运行时依赖 `@bc/router/components` 提供的基础组件和 `system`。应用需要注入 `Sys` 实现，用于登录检查、权限检查、错误上报和加载组件：

```tsx
import { Sys, SysSchema } from '@bc/router/components'
import { CInjection, config, Container } from '@e7w/easy-model'
import type { FC } from 'react'

class System extends Sys {
  LoadingComponent: FC = () => null

  reportError(error: Error) {
    console.error(error)
    return Promise.resolve()
  }

  checkAuth() {
    return true
  }

  checkPermission(permission: string) {
    return true
  }
}

config(
  <Container>
    <CInjection schema={SysSchema} ctor={System} />
  </Container>,
)
```

`@bc/router/components` 同时导出 `DefaultLayout`、`ProgressLayout`、`ErrorBoundary`、`NavTo404`、`withOutlet`、`Sys`、`SysSchema`、`system`，以及 `Loader`、`Menu` 类型。

## 文件路由规则

插件会扫描当前应用的 `src/pages` 目录。

- `index.tsx`：页面文件，必须导出 `Page`。
- `layout.tsx`：布局文件，必须导出 `Layout`。
- `meta.ts`：页面元信息文件，按需导出 meta 字段。
- `[id]`：动态路由参数，例如 `src/pages/users/[id]/index.tsx` 会生成 `/users/:id`。同一路径中的多个动态参数都会被转换。
- `(group)`：分组路由目录，不进入最终 URL，例如 `src/pages/(menu)/users/index.tsx` 会生成 `/users`。
- `{edit}`：动作路由片段，会生成普通路径 `edit`，并在路由 `handle.isAction` 中标记为动作路由。动作路由会挂到最近的父页面下面，父页面会通过 `withOutlet` 渲染动作页出口。
- 没有页面文件的路由会使用 `NavTo404`，没有布局文件的路由会使用默认布局。

页面示例：

```tsx
import type { FC } from 'react'

export const Page: FC = () => {
  return <div>页面内容</div>
}
```

布局示例：

```tsx
import type { FC, PropsWithChildren } from 'react'
import { Outlet } from 'react-router'

export const Layout: FC<PropsWithChildren> = () => {
  return <Outlet />
}
```

## 分组路由

用括号包裹的目录会被识别为分组路由。分组目录可以承载 `layout.tsx` 和 `meta.ts`，用于组织页面、菜单和布局，但目录名本身会从最终路由路径与权限 key 中移除。

示例目录：

```text
src/pages
├── (menu)
│   ├── layout.tsx
│   └── users
│       ├── index.tsx
│       └── meta.ts
└── (no-menu)
    └── login
        ├── index.tsx
        └── meta.ts
```

生成结果：

| 文件路径                              | 最终路径 | 默认权限 key |
| ------------------------------------- | -------- | ------------ |
| `src/pages/(menu)/users/index.tsx`    | `/users` | `users`      |
| `src/pages/(no-menu)/login/index.tsx` | `/login` | `login`      |

分组目录适合表达“有菜单布局”和“无菜单布局”这类结构差异。分组名只服务于文件组织，不应该被业务代码当作真实 URL 片段使用。

## meta 规则

`meta.ts` 支持以下导出：

```ts
import type { Loader } from '@bc/router/components'

export const name = '页面标题'
export const icon = 'home'
export const skipAuth = false
export const skipPermission = false
export const permission = 'users:list'

export const loader: Loader = async ({ params, query, pathname }) => {
  return { params, query, pathname }
}
```

- `name`：用于 `document.title` 和菜单名称。
- `icon`：菜单图标标识。
- `skipAuth`：是否跳过登录检查，默认不跳过。
- `skipPermission`：是否跳过权限检查，默认不跳过。
- `loader`：React Router loader，接收 `params`、`query` 和标准化后的 `pathname`。
- `permission`：覆盖路由 permission key。

权限 key 由最终路径生成：先移除分组目录，再去掉开头 `/`，把动态参数中的 `:` 替换为 `_`，最后把路径分隔符 `/` 替换为 `:`。例如 `/users/:id` 对应 `users:_id`。如果导出 `permission`，则登录态通过后直接使用该值做权限检查；如果导出 `skipPermission = true`，则跳过权限检查，菜单项也不会带 `permission`。

如果配置了 `permissionPathPrefix`，未显式导出 `permission` 的页面会使用带前缀的最终路径作为权限路径，例如 `/users/:id` 对应 `/bc-app/users/:id`。显式导出的 `permission` 仍然优先生效。

每次页面 loader 执行时会按顺序处理：

1. 生成 `req`，包含 `params`、`query`、`pathname`。
2. 未配置 `skipAuth` 时调用 `system.checkAuth()`，失败后跳转 `/login?from=当前地址`。
3. 未配置 `skipPermission` 时调用 `system.checkPermission(permission)`，失败后跳转 `/403`。
4. 根据 `name` 设置 `document.title`，没有 `name` 时恢复进入应用时的默认标题。
5. 如果导出了 `loader`，调用 `loader(req)` 并返回结果。

## 产物和虚拟模块

- `virtual:bc-router` 导出 `routes` 和 `menu`。
- `routes` 顶层包含 `ProgressLayout`、统一 `ErrorBoundary` 和兜底 `* -> NavTo404` 路由。
- `menu` 是以 `/` 为根节点的菜单树，只包含路由生成阶段能推导出的名称、路径、图标、权限 key 和子节点。
- 构建时会额外生成 `root.json`，内容是根菜单树。
- 开发服务中新增、删除或修改 `index.tsx`、`layout.tsx`、`meta.ts` 会触发相关模块热更新。

## 开发约定

- 只把跨应用通用的路由生成逻辑放在本包；单个应用的鉴权、菜单展示和页面布局细节放在应用内。
- 页面、布局和 meta 的导出名称必须稳定，不使用默认导出。
- 新增 meta 字段前要确认它会影响路由生成、菜单生成还是运行时 loader，并补充类型。
- 修改路径解析规则时，要同时考虑动态路由、动作路由、嵌套路由和菜单树。
- 不在插件里读取业务数据或具体权限表；插件只负责生成路由结构和调用注入的系统能力。
- 当前 meta 通过静态文本解析读取，仅支持字面量形式的 `name`、`icon`、`skipAuth`、`skipPermission`、`permission` 和 `loader` 导出识别。

## 测试标准

router 包测试应覆盖生成结果和运行时行为，不能只测试单个工具函数。

- 覆盖基础页面、嵌套路由、动态路由和动作路由的路径生成。
- 覆盖 `layout.tsx` 存在和缺失时的生成结果。
- 覆盖 `meta.ts` 的 `name`、`icon`、`skipAuth`、`skipPermission`、`permission`、`loader` 行为。
- 覆盖权限 key 生成规则，特别是动态参数和多级路径。
- 覆盖 `virtual:bc-router` 导出的 `routes`、`menu` 结构。
- 覆盖 `root.json` 生成。
- 覆盖开发模式下路由文件新增、修改、删除会触发模块更新。
- 覆盖 `system.checkAuth`、`system.checkPermission`、`system.reportError` 的调用路径。

测试文件使用 `*.test.ts` 或 `*.test.tsx` 命名。涉及文件扫描时使用临时目录构造最小 `src/pages`，测试结束后清理；涉及页面流程时在应用包补充 e2e 测试。

## 提交前检查

提交涉及本包的改动前至少执行：

```bash
vp run @bc/router#test
vp run @bc/router#build
```

如果修改会影响应用路由生成，再验证使用方：

```bash
vp run bc-app#test
vp run bc-app#build
```

跨包改动或不确定影响范围时执行仓库级验证：

```bash
vp run ready
```
