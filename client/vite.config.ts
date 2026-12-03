import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// ASP.NET API from Piletimyyk.Api/Properties/launchSettings.json ("http" profile).
const apiUrl = 'http://localhost:5237'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': apiUrl,
      '/ws': { target: apiUrl, ws: true },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/tests/setup.ts',
  },
  build: {
    // ASP.NET serves the built app from wwwroot (UseDefaultFiles + UseStaticFiles).
    outDir: '../Piletimyyk.Api/wwwroot',
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        // Libraries in their own chunks: each stays under the 500 kB warning limit, and browsers
        // keep them cached when only our own code changes.
        codeSplitting: {
          groups: [
            { name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
            { name: 'radix', test: /[\\/]node_modules[\\/](@radix-ui|radix-ui)[\\/]/ },
          ],
        },
      },
    },
  },
})
