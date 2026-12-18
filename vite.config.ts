import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base relativo para funcionar no GitHub Pages (/App-reunioes/)
export default defineConfig({
  base: './',
  plugins: [react()],
})
