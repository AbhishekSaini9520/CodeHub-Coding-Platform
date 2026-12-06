import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    // Polyfill process.env for @babel/traverse & @babel/generator in the browser
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
})
