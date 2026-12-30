export const REPO = 'https://github.com/bautrey37/openChef'
export const LATEST_RELEASE = `${REPO}/releases/latest`
export const ROADMAP = `${REPO}/blob/main/ROADMAP.md`

export const pages = [
  {
    file: 'docs/self-hosting.md',
    path: 'docs/self-hosting',
    description:
      'Run openChef on your own server with Docker and Tailscale: setup, adding people, updates and settings.',
  },
  {
    file: 'docs/user-guide.md',
    path: 'docs/user-guide',
    description:
      'How to keep the pantry, get recipe ideas, change a recipe by asking and cook step by step in openChef.',
  },
  {
    file: 'CHANGELOG.md',
    path: 'changelog',
    description: 'What changed in each openChef release, newest first.',
  },
  {
    file: 'docs/privacy.md',
    path: 'privacy',
    description:
      'What openChef sends to Anthropic, GitHub and other services, what stays on your server, and what this website sees.',
  },
]
