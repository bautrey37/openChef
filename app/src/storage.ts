import { SecureStorage } from '@aparajita/capacitor-secure-storage'

const SERVER_KEY = 'openchef.server'
const TOKEN_KEY = 'openchef.token'

export const storage = {
  loadServer: () => SecureStorage.getItem(SERVER_KEY),
  saveServer: (server: string) => SecureStorage.setItem(SERVER_KEY, server),
  loadToken: () => SecureStorage.getItem(TOKEN_KEY),
  saveToken: (token: string) => SecureStorage.setItem(TOKEN_KEY, token),
  clearToken: () => SecureStorage.removeItem(TOKEN_KEY),
}
