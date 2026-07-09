import config from '@bc/config/vite.pack'
import { defineConfig, mergeConfig, type UserConfig } from 'vite-plus'

export default mergeConfig(config as UserConfig, defineConfig({}))
