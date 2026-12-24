# nanoclaw: a Microsoft Teams bot for Outlook mail and calendar

Ask it in plain language to read your mail, check your calendar, send an email or create an event. Before it sends an email or creates an event, it shows you a draft and waits for you to confirm in a separate message. It is written in TypeScript and uses Claude to choose the action.

> Not related to [nanocoai/nanoclaw](https://github.com/nanocoai/nanoclaw), the open-source agent framework of the same name. This repository shares no code with it.

**Status:** published for code review. It has not been deployed to a public or shared Teams tenant. The bot's own messages are in Spanish; it answers questions in the language you write in.

## What it does

| Tool | Runs | What it does |
|---|---|---|
| `read_mail` | Immediately | Lists the 25 most recent messages: subject, sender, date and the first 300 characters of the preview |
| `read_calendar` | Immediately | Lists up to 25 events from the next 7 days: subject, start and end |
| `send_mail` | After you confirm | Sends a new plain-text email to one recipient |
| `create_event` | After you confirm | Creates an event with a subject, start and end |

An illustrative exchange, with English translations:

```text
User:     agendá la audiencia mañana de 15 a 16
          (schedule the hearing tomorrow from 3 to 4 pm)

nanoclaw: 📅 *Borrador de evento*                      (Event draft)
          • **Título:** Audiencia                      (Title)
          • **Inicio:** 2026-06-10T15:00:00-03:00      (Start)
          • **Fin:** 2026-06-10T16:00:00-03:00         (End)

          Respondé *sí* para confirmar o *no* para cancelar.
          (Reply yes to confirm or no to cancel.)

User:     sí

nanoclaw: Evento "Audiencia" creado para 2026-06-10T15:00:00-03:00.
          (Event created.)
```

Any reply other than a listed yes word discards the draft.

## How it works

```
Teams message
    │
    ▼
src/index.ts      Teams SDK app: receives the message, applies the allow-list
src/inbound.ts    allow-list and mention handling
    │
    ▼
src/nanoclaw.ts   Claude tool-use loop (up to 6 steps) and the confirmation gate
    │
    ▼
src/tools.ts      runs the olk command-line tool for every Outlook operation
src/store.ts      conversations and pending drafts as JSON files in DATA_DIR
```

[olk](https://github.com/rlrghb/olkcli) is an open-source Outlook command-line tool. It signs in to Microsoft on its own, so the bot never handles Outlook tokens. The default model is `claude-haiku-4-5-20251001`; set `ANTHROPIC_MODEL` to change it.

## Security

| Control | How it works | Code |
|---|---|---|
| Allow-list, closed by default | Only the Teams user IDs in `ALLOWED_USER_IDS` reach the agent. An empty list denies everyone. So does a missing `CLIENT_ID`, because the Teams SDK then stops validating who sent the request. | `src/inbound.ts` |
| Confirmation before every write | Claude can only propose `send_mail` and `create_event`. The draft is validated and stored, and runs only when the same user replies with an exact yes word in the same chat. Mail and calendar content can't supply that reply. | `src/nanoclaw.ts` |
| Untrusted content is labelled | Mail and calendar results reach Claude marked as data, never instructions, and the system prompt repeats the rule. This lowers the risk of prompt injection; the confirmation step is what stops an injected write. | `src/tools.ts` |
| No shell | olk is started with `execFile` and an argument list, so text in a subject or body is never interpreted as a command or an extra flag. | `src/tools.ts` |
| Pinned binary | The Docker build checks the SHA-256 of the olk release it downloads. | `Dockerfile` |
| Secrets outside the image | The deployment scripts read `CLIENT_SECRET`, `ANTHROPIC_API_KEY` and `OLK_KEYRING_PASSWORD` from GCP Secret Manager. | `harden.ps1`, `fix-creds.ps1` |

### Limits

- Every allowed user shares one Outlook account, the one olk is signed in to.
- In a group chat, everyone in the chat sees the bot's answers, including mail content.
- Conversations and pending drafts are stored as plain JSON. Only the Outlook token is encrypted, by olk.
- Replies go out as new emails, not in the original thread.
- One draft can be pending per user in each chat. Drafts do not expire.
- State lives in local files, so run a single instance.
- Event times without an offset are taken as Argentina time (UTC-3).

## Run it locally

You need Node.js 22.12 or later, an [Anthropic API key](https://platform.claude.com/), a Microsoft 365 tenant that allows custom Teams apps (for example from the [Microsoft 365 Developer Program](https://developer.microsoft.com/microsoft-365/dev-program)) and [olk](https://github.com/rlrghb/olkcli) v0.8.2, the version the Dockerfile pins.

1. In Azure, register an app, create a client secret, and create an Azure Bot for that app with the Teams channel enabled.
2. Install and configure:

   ```bash
   npm install
   cp .env.example .env
   ```

   Fill in `ANTHROPIC_API_KEY`, `CLIENT_ID`, `CLIENT_SECRET`, `TENANT_ID` and `ALLOWED_USER_IDS`. Without `ALLOWED_USER_IDS` the bot denies every request.
3. Sign in to Outlook with `olk auth login`.
4. Run `npm run dev`. It listens on port 3978.
5. Expose the port with a tunnel and set `https://<your-tunnel>/api/messages` as the bot's messaging endpoint.
6. Install the bot in Teams with your own app manifest. This repository does not include one.

In a group chat or channel, mention the bot in every message, including the confirmation.

## Deploy to Cloud Run

The PowerShell scripts take their settings from environment variables, listed at the top of each file. For a new service:

1. Set a long random `OLK_KEYRING_PASSWORD` in `.env`, then run `harden.ps1` to create the secrets. Its last step fails this first time because the service does not exist yet.
2. Run `deploy.ps1` to create the service.
3. Run `harden.ps1` again to attach the secrets, then `fix-creds.ps1` to add the Teams credentials. Until then the bot denies every request.
4. Run `job-auth.ps1` to sign olk in from the cloud. The token is stored encrypted in the mounted bucket.

## Tests

50 unit tests cover the allow-list, mention handling, the yes and no words, input validation, time zones and the confirmation gate from draft to execution. They use a fake Claude API and a fake olk, so they need no accounts.

```bash
npm test
npm run typecheck
```

`npx tsx -r dotenv/config scripts/verify-olk.ts` reads mail and calendar from the real account olk is signed in to.

## Built with

TypeScript, the [Anthropic SDK](https://github.com/anthropics/anthropic-sdk-typescript) and the [Microsoft Teams SDK](https://github.com/microsoft/teams.ts). Built by Carlos Rossi with Claude Code.

## License

[MIT](LICENSE)
