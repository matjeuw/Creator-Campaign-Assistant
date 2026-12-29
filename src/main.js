import './style.css'

const app = document.querySelector('#app')

app.innerHTML = `
  <main>
    <header class="masthead">
      <p class="kicker">AI studio for creators</p>
      <h1>Creator Campaign<br />Assistant</h1>
      <p class="lede">
        Drop in your niche, pick a platform, and get ideas, hooks, captions and
        campaign plans built for your channel.
      </p>
      <div class="ai-bar">
        <span id="ai-status" role="status">Starting…</span>
        <button id="ai-connect" class="ghost" type="button" hidden>Connect AI</button>
        <button id="ai-disconnect" class="ghost" type="button" hidden>Disconnect</button>
      </div>
      <div id="ai-signins" class="ai-signins" hidden></div>
    </header>

    <section class="panel">
      <div class="field">
        <label for="niche">Your niche</label>
        <input id="niche" placeholder="Example: fitness, beauty, gaming" />
      </div>

      <div class="field">
        <label for="platform">Platform</label>
        <select id="platform">
          <option>TikTok</option>
          <option>Instagram Reels</option>
          <option>YouTube Shorts</option>
        </select>
      </div>

      <div class="field">
        <label for="goal">Your goal</label>
        <input id="goal" placeholder="Example: grow my audience" />
      </div>

      <button id="generate" type="button">✦ Generate ideas</button>

      <p id="hint" class="hint"></p>
    </section>

    <section class="output">
      <h2>Your ideas</h2>
      <p id="output" class="output-body">
        Connect your AI, fill in the form, and press Generate ideas.
      </p>
    </section>

    <aside class="deck" aria-labelledby="deck-title">
      <h2 id="deck-title">From the idea deck</h2>
      <p class="deck-note">Samples, not AI results — a taste of what you can make.</p>

      <article class="card">
        <div class="art art-one"></div>
        <p class="tag">TikTok · content idea</p>
        <h3>I styled one hoodie three ways</h3>
        <p>Cut fast between three looks, then ask viewers which one wins.</p>
      </article>

      <article class="card">
        <div class="art art-two"></div>
        <p class="tag">Reels · opening hook</p>
        <h3>My desk looked expensive. It cost me €30.</h3>
        <p>Open on the finished setup, then reveal where you saved money.</p>
      </article>

      <article class="card">
        <div class="art art-three"></div>
        <p class="tag">Shorts · brand campaign</p>
        <h3>The 7-day refill challenge</h3>
        <p>Pair with a bottle brand: day one setup, midweek check-in, final verdict.</p>
      </article>
    </aside>
  </main>
`

const el = (id) => document.getElementById(id)
const statusLine = el('ai-status')
const connectBtn = el('ai-connect')
const disconnectBtn = el('ai-disconnect')
const signIns = el('ai-signins')
const generateBtn = el('generate')
const hint = el('hint')
const output = el('output')

const KEY = 'tpk_kgl_QXXoeymS0M1KG9ouyZX4'

connectAi()

async function connectAi() {
  try {
    const { AiConnect, finalAnswer, runConversation } = await import('@tensorpass/aiconnect')

    const client = new AiConnect({ siteKey: KEY })

    const SYSTEM = `You are Creator Campaign Assistant, an expert short-form
content strategist. Give practical, original, platform-specific suggestions.
Use short headings and numbered ideas. Never invent performance statistics.`

    let transcript = [{ role: 'system', content: SYSTEM }]
    let busy = false

    const STATUS_TEXT = {
      checking: 'Looking for your AI…',
      noWallet: 'No AI Wallet found — sign in below.',
      disconnected: 'Connect your AI to generate ideas.',
      connecting: 'Approve this site in the AI Wallet window.',
      signingIn: 'Finish signing in in the new window.',
    }

    function render(state) {
      const connected = state.status === 'connected'
      connectBtn.hidden = state.status !== 'disconnected' && state.status !== 'error'
      disconnectBtn.hidden = !connected
      signIns.hidden = state.status !== 'noWallet'
      generateBtn.disabled = !connected || busy

      if (connected) {
        statusLine.textContent = `Answered by your ${state.providerName} account.`
      } else if (state.status === 'error') {
        statusLine.textContent = state.message
      } else {
        statusLine.textContent = STATUS_TEXT[state.status] ?? 'AI not connected.'
      }
    }

    render(client.state)
    client.subscribe(render)

    connectBtn.addEventListener('click', () => {
      client.connect().catch((e) => { statusLine.textContent = e.message })
    })

    disconnectBtn.addEventListener('click', async () => {
      try {
        await client.disconnect()
      } catch (e) {
        statusLine.textContent = e.message
      }
      transcript = [{ role: 'system', content: SYSTEM }]
      output.textContent = 'Disconnected.'
    })

    for (const account of client.webAccounts) {
      const b = document.createElement('button')
      b.type = 'button'
      b.textContent =
        account === 'tensorpass'
          ? 'Continue with TensorPass'
          : 'Continue with OpenRouter'
      b.addEventListener('click', () => {
        client.signIn(account).catch((e) => { statusLine.textContent = e.message })
      })
      signIns.append(b)
    }

    generateBtn.addEventListener('click', async () => {
      if (busy) return

      const state = await client.settledState()

      if (state.status !== 'connected') {
        hint.textContent = 'Connect an AI account first.'
        return
      }

      const niche = el('niche').value.trim()
      const platform = el('platform').value
      const goal = el('goal').value.trim()

      if (!niche || !goal) {
        hint.textContent = 'Please fill in your niche and your goal.'
        return
      }

      const question = `Create 8 content ideas for a ${niche} creator on ${platform}.
Their main goal is: ${goal}.
For each idea give: a title, the concept, the opening line or shot, three beats,
and a call to action. Then add 5 hooks and 12 hashtags.`

      busy = true
      generateBtn.disabled = true
      generateBtn.textContent = 'Generating…'
      hint.textContent = `Waiting for ${state.providerName}…`
      output.textContent = ''

      const asked = { role: 'user', content: question }

      try {
        const added = await runConversation({
          session: state.session,
          messages: [...transcript, asked],
          onText: (chunk) => {
            output.textContent += chunk
          },
        })

        transcript = [...transcript, asked, ...added]

        const done = finalAnswer(added)
        if (done?.content) output.textContent = done.content
        if (!output.textContent.trim()) output.textContent = 'The AI returned no text.'

        hint.textContent = `Generated by your ${state.providerName} account.`
      } catch (error) {
        hint.textContent = error.message
      } finally {
        busy = false
        generateBtn.textContent = '✦ Generate ideas'
        render(client.state)
      }
    })
  } catch (error) {
    statusLine.textContent =
      'AI could not load: ' + (error?.message ?? 'unknown error')
  }
}
