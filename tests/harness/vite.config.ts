import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  root: 'tests/harness',
  publicDir: '../../public', // the fonts
  plugins: [react()],
})
