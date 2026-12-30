import { describe, expect, it } from 'vitest'
import { fromFullAddress, fromName, isTailscale, readName, tailscaleName } from './address'

describe('a Tailscale name', () => {
  it.each([
    ['openchef.yak-bebop', 'openchef.yak-bebop'],
    ['Openchef.Yak-Bebop ', 'openchef.yak-bebop'],
    ['https://openchef.yak-bebop.ts.net', 'openchef.yak-bebop'],
    ['https://openchef.yak-bebop.ts.net/', 'openchef.yak-bebop'],
    ['openchef.https://kitchen.yak-bebop.ts.net/#/cook', 'kitchen.yak-bebop'],
    ['openchef.openchef.yak-bebop.ts.net', 'openchef.yak-bebop'],
  ])('is read from %s', (typed, name) => expect(readName(typed)).toBe(name))

  it('makes the address', () => {
    expect(fromName('openchef.yak-bebop')).toBe('https://openchef.yak-bebop.ts.net')
  })

  it.each(['', 'openchef.', 'openchef', 'a.b.c', 'openchef.yak bebop', 'https://a.b.ts.net:8443'])(
    'is refused when it is "%s"',
    (name) => expect(fromName(readName(name))).toBeNull(),
  )

  it('is found in a stored address only when nothing would be lost', () => {
    expect(tailscaleName('https://openchef.yak-bebop.ts.net')).toBe('openchef.yak-bebop')
    expect(tailscaleName('http://openchef.yak-bebop.ts.net')).toBeNull()
    expect(tailscaleName('https://openchef.yak-bebop.ts.net:8443')).toBeNull()
    expect(tailscaleName('https://openchef.example.com')).toBeNull()
  })
})

describe('a full address', () => {
  it.each([
    ['openchef.example.com', 'https://openchef.example.com'],
    ['https://openchef.example.com/', 'https://openchef.example.com'],
    ['openchef.example.com:8443', 'https://openchef.example.com:8443'],
    ['http://192.168.1.5:4000', 'http://192.168.1.5:4000'],
    ['https://example.com/openchef/', 'https://example.com/openchef'],
  ])('is read from %s', (typed, address) => expect(fromFullAddress(typed)).toBe(address))

  it.each(['', 'ftp://example.com', 'two words'])('is refused when it is "%s"', (typed) =>
    expect(fromFullAddress(typed)).toBeNull(),
  )

  it('knows a Tailscale one', () => {
    expect(isTailscale('https://openchef.yak-bebop.ts.net:8443')).toBe(true)
    expect(isTailscale('https://openchef.example.com')).toBe(false)
  })
})
