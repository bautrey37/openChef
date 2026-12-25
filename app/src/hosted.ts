export const HOSTED_SERVER = 'https://openchef-app.autrey.dev'

// Stored in place of the address, so a release with a new address moves everyone.
const HOSTED = 'hosted'

export const toStored = (server: string, hosted: string) => (server === hosted ? HOSTED : server)

export const fromStored = (stored: string | null, hosted: string) =>
  stored === HOSTED ? hosted : stored
