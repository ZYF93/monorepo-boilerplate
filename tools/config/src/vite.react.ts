import './types.d.ts'

import pluginDecorators from '@babel/plugin-proposal-decorators'
import presetEnv from '@babel/preset-env'
import presetTS from '@babel/preset-typescript'
import babel from '@rolldown/plugin-babel'
import react from '@vitejs/plugin-react'
import svgr from 'vite-plugin-svgr'
import { defineConfig, mergeConfig } from 'vite-plus'

import postcss from './postcss.config.ts'
import config from './vite.base.ts'

export default mergeConfig(
  config,
  defineConfig({
    css: {
      postcss,
    },
    resolve: {
      tsconfigPaths: true,
    },
    plugins: [
      svgr(),
      react(),
      babel({
        presets: [[presetEnv, { modules: false }], presetTS],
        plugins: [[pluginDecorators, { version: '2023-11' }]],
      }),
    ],
  }),
)
