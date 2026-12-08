import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'io.github.bautrey37.openchef',
  appName: 'openChef',
  webDir: 'dist',
  plugins: {
    // Native HTTP lets the app call the server on another origin without CORS.
    CapacitorHttp: { enabled: true },
  },
}

export default config
