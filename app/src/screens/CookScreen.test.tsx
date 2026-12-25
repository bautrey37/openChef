import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Recipe, Turn, TurnRequest, Units } from '../api'
import { goBack } from '../back'
import { fakeServer, json } from '../test/fakeServer'
import { casserole } from '../test/recipes'
import { recognition, stubSpeech } from '../test/speech'
import { CookScreen } from './CookScreen'

const IDEAS = [
  { title: 'Sweet potato casserole', summary: 'Spiced, with a crumble', minutes: 120 },
  { title: 'Brown butter mash', summary: 'With sage', minutes: 40 },
]

const turn = (overrides: Partial<Turn>): Turn => ({
  reply: 'Here it is.',
  ideas: [],
  recipe: null,
  tags: [],
  suggestions: [],
  ...overrides,
})

function withOats(): Recipe {
  const recipe = casserole()
  recipe.title = 'Sweet potato casserole with oat topping'
  recipe.groups[1].items[0] = {
    key: 'oats',
    name: 'rolled oats',
    metric: { quantity: 70, unit: 'g' },
    us: { quantity: 0.75, unit: 'cup' },
  }
  recipe.steps[1].text = 'Fold in the oats.'
  return recipe
}

function cookServer(...replies: (Turn | Response)[]) {
  const requests: TurnRequest[] = []
  fakeServer({
    'POST /api/cook/turns': (init) => {
      requests.push(JSON.parse(init.body as string))
      const reply = replies.shift()
      return reply instanceof Response ? reply : json(reply)
    },
  })
  return requests
}

const cookScreen = (units: Units | null = null) => (
  <CookScreen connection={{ server: '', token: 't' }} units={units} onUnauthorized={vi.fn()} />
)
const renderCook = () => render(cookScreen())

async function say(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(screen.getByRole('textbox', { name: 'Message' }), `${text}{Enter}`)
}

async function openCasserole() {
  const user = userEvent.setup()
  renderCook()
  await say(user, 'Sweet potato casserole')
  await screen.findByRole('heading', { name: 'Sweet potato casserole with pecan topping' })
  return user
}

const onPhone = () => vi.stubGlobal('matchMedia', () => ({ matches: false }))

function swipe(element: Element, dx: number) {
  fireEvent.touchStart(element, { touches: [{ clientX: 200, clientY: 300 }] })
  fireEvent.touchEnd(element, { changedTouches: [{ clientX: 200 + dx, clientY: 310 }] })
}

beforeEach(() => localStorage.clear())

describe('the Cook tab', () => {
  it('suggests ideas and opens the one picked', async () => {
    const requests = cookServer(
      turn({ reply: 'Two ideas, sweet potatoes first.', ideas: IDEAS }),
      turn({ reply: 'Here is the casserole.', recipe: casserole() }),
    )
    const user = userEvent.setup()
    renderCook()

    await say(user, 'A Thanksgiving side')
    await user.click(await screen.findByRole('button', { name: /Sweet potato casserole/ }))

    expect(
      await screen.findByRole('heading', { name: 'Sweet potato casserole with pecan topping' }),
    ).toBeInTheDocument()
    expect(screen.getByText('110 g')).toBeInTheDocument()
    expect(requests[0]).toEqual({ message: 'A Thanksgiving side', history: [], recipe: null })
    expect(requests[1].message).toBe("Let's make this one: Sweet potato casserole")
    expect(requests[1].history[1].text).toContain('Ideas: Sweet potato casserole; Brown butter mash')
  })

  it('marks what a message changed and undoes it', async () => {
    const requests = cookServer(
      turn({ recipe: casserole() }),
      turn({
        reply: 'Swapped the pecans for oats.',
        recipe: withOats(),
        tags: [{ key: 'oats', text: 'From your pantry' }],
      }),
    )
    const user = await openCasserole()

    await say(user, 'No pecans')

    expect(await screen.findByText('From your pantry')).toBeInTheDocument()
    expect(screen.getByText('pecans, chopped').closest('del')).not.toBeNull()
    expect(screen.getByText('rolled oats').closest('ins')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Recipe updated: 4 changes' })).toBeInTheDocument()
    expect(requests[1].recipe?.title).toBe('Sweet potato casserole with pecan topping')
    expect(screen.getAllByRole('button', { name: 'Undo' })).toHaveLength(1)

    await user.click(within(screen.getByRole('status')).getByRole('button', { name: 'Undo' }))

    expect(
      screen.getByRole('heading', { name: 'Sweet potato casserole with pecan topping' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('rolled oats')).toBeNull()
    expect(screen.getByText('Recipe updated: 4 changes').closest('del')).not.toBeNull()
  })

  it('keeps a change and clears its marks for good', async () => {
    cookServer(
      turn({ recipe: casserole() }),
      turn({
        reply: 'Swapped the pecans for oats.',
        recipe: withOats(),
        tags: [{ key: 'oats', text: 'From your pantry' }],
      }),
    )
    const user = await openCasserole()
    await say(user, 'No pecans')
    await screen.findByText('From your pantry')

    cleanup()
    renderCook()
    const bar = screen.getByRole('status')
    expect(within(bar).getByText('Swapped the pecans for oats.')).toBeInTheDocument()

    await user.click(within(bar).getByRole('button', { name: 'Keep' }))

    expect(screen.getByText('rolled oats').closest('ins')).toBeNull()
    expect(screen.queryByText('pecans, chopped')).toBeNull()
    expect(screen.queryByText('From your pantry')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()

    cleanup()
    renderCook()
    expect(
      screen.getByRole('heading', { name: 'Sweet potato casserole with oat topping' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('says when a message left the recipe as it was', async () => {
    cookServer(turn({ recipe: casserole() }), turn({ reply: 'When the edges are set.' }))
    const user = await openCasserole()

    await say(user, 'How do I know it is done?')

    expect(await screen.findByText('When the edges are set.')).toBeInTheDocument()
    expect(screen.getByText('Recipe unchanged')).toBeInTheDocument()
  })

  it('sends a dictated message without refilling it', async () => {
    stubSpeech()
    const requests = cookServer(turn({ reply: 'Three ideas.', ideas: IDEAS }))
    const user = userEvent.setup()
    renderCook()

    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Dictate' }))
    recognition().hear('something with sweet potatoes')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    recognition().hear('something with sweet potatoes please')

    expect(await screen.findByText('Three ideas.')).toBeInTheDocument()
    expect(requests[0].message).toBe('something with sweet potatoes')
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveValue('')
  })

  it("scales servings and follows the household's units", async () => {
    cookServer(turn({ recipe: casserole() }))
    const user = userEvent.setup()
    const { rerender } = renderCook()
    await say(user, 'Sweet potato casserole')
    await screen.findByRole('heading', { name: 'Sweet potato casserole with pecan topping' })

    await user.click(screen.getByRole('button', { name: 'More servings' }))
    await user.click(screen.getByRole('button', { name: 'More servings' }))

    expect(screen.getByText('120 g')).toBeInTheDocument()
    expect(screen.getByText('6 medium')).toBeInTheDocument()

    rerender(cookScreen('us'))

    expect(screen.getByText('⅔ cup')).toBeInTheDocument()
  })

  it('explains why a message failed and sends it again', async () => {
    const requests = cookServer(
      json({ errors: { detail: 'Service Unavailable', ai: 'not_configured' } }, 503),
      turn({ reply: 'Two ideas.', ideas: IDEAS }),
    )
    const user = userEvent.setup()
    renderCook()

    await say(user, 'Dinner')

    expect(await screen.findByRole('alert')).toHaveTextContent('needs an Anthropic API key')
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Two ideas.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(requests[1]).toEqual({ message: 'Dinner', history: [], recipe: null })
  })

  it('keeps the recipe, the conversation and the message when the daily limit is reached', async () => {
    cookServer(
      turn({ reply: 'Here is the casserole.', recipe: casserole() }),
      json({ errors: { detail: 'Too Many Requests', ai: 'daily_limit' } }, 429),
    )
    const user = await openCasserole()

    await say(user, 'No pecans')

    expect(await screen.findByRole('alert')).toHaveTextContent("today's limit is reached")
    expect(screen.getByText('No pecans')).toBeInTheDocument()
    expect(screen.getAllByText('Here is the casserole.').length).toBeGreaterThan(0)
    expect(
      screen.getByRole('heading', { name: 'Sweet potato casserole with pecan topping' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Start cooking' }))
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument()
  })

  it('says why a message failed while the recipe covers the chat', async () => {
    onPhone()
    cookServer(
      turn({ recipe: casserole() }),
      json({ errors: { detail: 'Too Many Requests', ai: 'daily_limit' } }, 429),
    )
    const user = await openCasserole()

    await say(user, 'No pecans')

    expect(await screen.findByText(/today's limit is reached/, { selector: '.toast p' })).toBeInTheDocument()
  })

  it('walks through the steps with the amounts each one needs', async () => {
    cookServer(turn({ recipe: casserole() }))
    const user = await openCasserole()

    await user.click(screen.getByRole('button', { name: 'Start cooking' }))

    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument()
    const step = screen.getByRole('listitem', { current: 'step' })
    expect(within(step).getByText('5 medium')).toBeInTheDocument()

    await user.click(within(step).getByRole('button', { name: 'Start a 50 minute timer' }))
    expect(within(step).getByRole('status')).toHaveTextContent('50:00 left')

    await user.click(screen.getByRole('button', { name: 'Next step' }))
    await user.click(screen.getByRole('button', { name: 'Done cooking' }))

    expect(screen.getByRole('status')).toHaveTextContent('Enjoy the meal.')
    expect(screen.getByRole('button', { name: 'Start cooking' })).toBeInTheDocument()
  })

  it('swipes between steps without finishing', async () => {
    cookServer(turn({ recipe: casserole() }))
    const user = await openCasserole()
    await user.click(screen.getByRole('button', { name: 'Start cooking' }))

    swipe(screen.getByRole('listitem', { current: 'step' }), -100)
    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument()

    swipe(screen.getByRole('listitem', { current: 'step' }), -100)
    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument()

    swipe(screen.getByRole('listitem', { current: 'step' }), 100)
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument()
  })

  it('resumes at the step you left', async () => {
    cookServer(turn({ recipe: casserole() }))
    const user = await openCasserole()

    await user.click(screen.getByRole('button', { name: 'Start cooking' }))
    await user.click(screen.getByRole('button', { name: 'Next step' }))
    await user.click(screen.getByRole('button', { name: 'Back to recipe' }))
    await user.click(screen.getByRole('button', { name: 'Resume at step 2' }))

    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument()
  })

  it('keeps the recipe after a reload', async () => {
    cookServer(turn({ recipe: casserole() }))
    const user = userEvent.setup()
    const first = renderCook()
    await say(user, 'Sweet potato casserole')
    await screen.findByRole('heading', { name: 'Sweet potato casserole with pecan topping' })

    first.unmount()
    renderCook()

    expect(
      screen.getByRole('heading', { name: 'Sweet potato casserole with pecan topping' }),
    ).toBeInTheDocument()
  })

  it('flags a change made from the chat until the recipe is shown', async () => {
    cookServer(
      turn({ recipe: casserole() }),
      turn({ reply: 'Swapped the pecans for oats.', recipe: withOats() }),
    )
    const user = await openCasserole()

    await user.click(screen.getByRole('button', { name: 'Chat' }))
    await say(user, 'No pecans')
    await user.click(await screen.findByRole('button', { name: 'Recipe, has changes' }))

    expect(screen.getByRole('button', { name: 'Chat' })).toBeInTheDocument()
  })

  it('goes back to the recipe from the chat and from cook mode', async () => {
    cookServer(turn({ recipe: casserole() }))
    const user = await openCasserole()

    await user.click(screen.getByRole('button', { name: 'Chat' }))
    act(() => void goBack())
    expect(screen.getByRole('button', { name: 'Chat' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Start cooking' }))
    act(() => void goBack())
    expect(screen.getByRole('button', { name: 'Start cooking' })).toBeInTheDocument()
    expect(goBack()).toBe(false)
  })

  it('starts over and can bring the recipe back', async () => {
    cookServer(turn({ recipe: casserole() }))
    const user = await openCasserole()

    await user.click(screen.getByRole('button', { name: 'Chat' }))
    await user.click(screen.getByRole('button', { name: 'Start over' }))

    expect(screen.getByRole('button', { name: 'What can I cook tonight?' })).toBeInTheDocument()
    await user.click(within(screen.getByRole('status')).getByRole('button', { name: 'Undo' }))

    expect(
      screen.getByRole('heading', { name: 'Sweet potato casserole with pecan topping' }),
    ).toBeInTheDocument()
  })

  it('names ingredient groups only when there are several', async () => {
    const single = casserole()
    single.groups = single.groups.slice(0, 1)
    cookServer(turn({ recipe: casserole() }), turn({ recipe: single }), turn({ reply: 'Enjoy.' }))
    const user = await openCasserole()

    expect(screen.getByRole('heading', { level: 3, name: 'For the filling' })).toBeInTheDocument()

    await say(user, 'No topping')

    await screen.findByRole('button', { name: 'Recipe updated: 1 change' })
    expect(screen.getByRole('heading', { level: 3, name: 'For the topping' })).toBeInTheDocument()

    await say(user, 'Thanks')

    await screen.findByText('Enjoy.')
    expect(screen.queryByRole('heading', { level: 3 })).toBeNull()
  })

  it('swipes sideways between the recipe and the chat', async () => {
    onPhone()
    cookServer(turn({ recipe: casserole() }))
    await openCasserole()
    const title = screen.getByRole('heading', { name: 'Sweet potato casserole with pecan topping' })
    const panes = title.closest('.cook__panes')!
    const drag = (dx: number, dy: number) => {
      fireEvent.touchStart(panes, { touches: [{ clientX: 200, clientY: 300 }] })
      fireEvent.touchMove(panes, { touches: [{ clientX: 200 + dx, clientY: 300 + dy }] })
      fireEvent.touchEnd(panes, { changedTouches: [{ clientX: 200 + dx, clientY: 300 + dy }] })
    }

    drag(-20, -150)
    expect(screen.getByRole('button', { name: 'Chat' })).toBeInTheDocument()

    drag(-150, 10)
    expect(screen.getByRole('button', { name: 'Recipe' })).toBeInTheDocument()

    drag(150, 10)
    expect(screen.getByRole('button', { name: 'Chat' })).toBeInTheDocument()
  })

  it('nudges towards the chat the first time only', async () => {
    onPhone()
    cookServer(turn({ recipe: casserole() }))
    await openCasserole()

    expect(await screen.findByText('Swipe for chat')).toBeInTheDocument()

    cleanup()
    renderCook()
    await screen.findByRole('heading', { name: 'Sweet potato casserole with pecan topping' })
    await new Promise((resolve) => setTimeout(resolve, 700))
    expect(screen.queryByText('Swipe for chat')).toBeNull()
  })

  it('skips the nudge once you have found the chat', async () => {
    onPhone()
    cookServer(turn({ recipe: casserole() }))
    const user = await openCasserole()

    await user.click(screen.getByRole('button', { name: 'Chat' }))
    await user.click(screen.getByRole('button', { name: 'Recipe' }))

    await new Promise((resolve) => setTimeout(resolve, 700))
    expect(screen.queryByText('Swipe for chat')).toBeNull()
  })
})
