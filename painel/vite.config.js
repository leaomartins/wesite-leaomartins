import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Em dev o painel roda em :5173 e a API em :4010. O proxy faz as duas
    // parecerem a mesma origem, que e o que o cookie de sessao exige — sem isso
    // o login funciona e a proxima chamada volta 401.
    proxy: {
      '/api': { target: 'http://127.0.0.1:4010', changeOrigin: true },
      '/f': { target: 'http://127.0.0.1:4010', changeOrigin: true },
    },
  },
  build: { outDir: 'dist', emptyOutDir: true },
})
