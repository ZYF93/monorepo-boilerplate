import config from "@bc/config/vite.react";
import env from "@bc/env";
import router from "@bc/router";
import { defineConfig, mergeConfig } from "vite-plus";

export default mergeConfig(
  config,
  defineConfig({
    resolve: {
      dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime"],
    },
    plugins: [router(), env()],
  }),
);
