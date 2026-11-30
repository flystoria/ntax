import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'url'
import path from 'path'

const projectRoot = path.dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true,
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(projectRoot, 'index.html'),
        aiEntry: path.resolve(projectRoot, 'src/ai-entry.tsx')
      },
      output: {
        entryFileNames: 'assets/[name].js'
      }
    }
  },
  resolve: {
    alias: {
      '@': path.resolve(projectRoot, './src'),
      '@mono.co/connect': path.resolve(projectRoot, './src/mocks/mono-connect.ts')
    }
  }
})
