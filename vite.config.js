import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// https://vite.dev/config/
// SINGLE_FILE=1 → sbalí celou appku do jednoho index.html (inline JS/CSS),
// aby fungovala i po dvojkliku (file://) jako samostatná desktopová appka.
const singleFile = process.env.SINGLE_FILE === '1'

export default defineConfig({
  // Relativní cesty k assetům — appka pak funguje i po dvojkliku na index.html (file://).
  base: './',
  plugins: [react(), ...(singleFile ? [viteSingleFile()] : [])],
})
