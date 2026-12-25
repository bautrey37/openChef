import { ApiError, NoServerError, isUnauthorized } from '../api'

const serverProblem = (error: ApiError) =>
  error.status === 429
    ? 'Too many tries. Wait an hour, then try again.'
    : `The server had a problem (${error.status}). Try again.`

export function connectError(error: unknown) {
  if (error instanceof NoServerError) return "There's no openChef server at this address."
  if (isUnauthorized(error)) return "This server doesn't know your Tailscale login."
  if (error instanceof ApiError) return serverProblem(error)
  return "Can't reach this server. Check the address, and that Tailscale is on."
}

export function emailError(error: unknown) {
  if (error instanceof ApiError) return serverProblem(error)
  return "Can't reach the server. Check your connection, then try again."
}

export const codeError = (error: unknown) =>
  isUnauthorized(error) ? "That code didn't work. Check it, or send a new one." : emailError(error)
