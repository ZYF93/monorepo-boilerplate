declare module "virtual:bc-router" {
  import type { Menu } from "@bc/router/components";
  import type { RouteObject } from "react-router";

  export const routes: RouteObject[];
  export const menu: Menu;
  export const routePaths: readonly string[];
  export const routePathParams: Record<string, readonly string[]>;
  export type RoutePath = string;
  export type RoutePathParams = Record<string, Record<string, string>>;
}
