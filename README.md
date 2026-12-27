# FirstClick

Watch six little shoppers try to buy a jacket. Follow one to see what they clicked, what confused them, and whether the order they placed actually matches the task.

![FirstClick’s scripted example: animated shoppers moving between browser screenshots](./studio.png)

**Try it without a key.** The opening replay is recorded from scripted Playwright sessions, not a model or human study. Select a shopper to see their visit; drag the timeline to revisit a moment. Orange ticks mark confusion or actions with no visible effect.

## Run locally

Use Node 24 and a WebGL2 browser.

```sh
npm ci
npx playwright install chromium
npm run build
npm start
```

Open http://localhost:3000. Use `npm run dev` for development. This is a single-user local tool, not a public hosted service. Don't expose the server or use real personal details: demo orders are stored in `data/`, screenshots and events in `runs/`. Delete those directories when no longer needed.

## Run a model

Choose **Send in AI users**, select the clean shop or the version with five planted flaws, and start with one shopper. Each shopper gets up to 40 actions, with retries for invalid replies and transient provider errors. Provider charges may apply. Only the built-in shop is supported; human comparison and external websites aren't implemented yet.

The model receives the visible text and controls, action history and fictional shopper details. Screenshots drive the replay, not the model. Agents report confusion on a 0–3 scale; 2 or higher is marked as trouble. This is a hypothesis, not proof that real people struggle.

Use an OpenAI Chat Completions or Anthropic Messages compatible provider. The UI includes OpenAI, Gemini, Anthropic, NVIDIA, OpenRouter, Groq and local Ollama. For custom endpoints, set `FIRSTCLICK_ALLOWED_URLS` to a comma-separated list of trusted base URLs in `.env.local`, then restart. Keys entered in the form go through your local server to your chosen provider.

Alternatively configure `.env.local` for the benchmark or saved model option:

```ini
FIRSTCLICK_BASE_URL=http://localhost:11434/v1
FIRSTCLICK_MODEL=your-installed-model
FIRSTCLICK_API_FORMAT=openai
FIRSTCLICK_PER_MINUTE=35
# FIRSTCLICK_API_KEY=   # only for providers requiring a key
```

## Check a change

```sh
npm run typecheck
npm test
# With the app running from the same working directory:
npm run bench -- --scripted --runs 6 --need 6
npm run bench  # real provider, clean shop, requires 8 correct orders in 10 runs
```

Use `npm run example` to replace the bundled recording with a fresh scripted run against the flawed shop, then restart the server. The order checker compares product, colour, size, quantity, address, delivery and paid extras against the task independently of the agent's claim.
