# Dabba Ginti

A voice-first packing list for independent tiffin kitchens in Pune. A cook can change lunch quantities, resolve two customers with the same first name, and hear the route total with the exceptions that matter at handoff. Built for the Scaler × Wispr Flow **Livelihoods and small business** track. The four seeded customers are fictional.

## Run the full prototype

Install Docker with Compose, then run these commands in a terminal.

```sh
git clone https://github.com/swapnil-hajare/dabba-ginti.git
cd dabba-ginti
docker compose up
```

Open **http://localhost:8080** on the computer running Docker. The app starts without a secret, API key, account, or .env file. The first build needs internet to install CPU wheels and download the 59.7 MB multilingual Whisper model. Its SHA-256 is verified during the build. Subsequent local recognition works offline. Set `DABBA_PORT` to use a different host port. Optional settings are documented in [.env.example](.env.example).

Click **Start microphone** once and allow microphone access. Speak a short sentence, then pause. The app listens again after its reply. Use a quiet first turn and select the language you expect to speak most. The recognizer supports English, Hindi and Marathi, with a small vocabulary for mixed-language packing commands. Recognition accuracy varies with speakers and noise. Say **bas** to stop listening. The typed field and example buttons use the same order logic and remain available if speech is unavailable.

## Reproduce the packing task

| Say | Expected result |
| --- | --- |
| “Skip Neha today” | The assistant asks which building. The total stays at five. |
| “Gulmohar”, then “yes” | Only Gulmohar’s Neha is skipped. Surabhi’s Neha still receives one. |
| “Give Amit one extra” | Amit’s usual one becomes a proposed two. |
| “No, total three”, then “yes” | Amit gets three. The corrected quantity is applied once. |
| “How many boxes in Kothrud?” | Four in Kothrud, including Amit’s three. Karve Nagar has two. Six overall. |

Try “Amit ke liye ek extra”, “अमितला एक जास्त”, “Kothrud ke kitne?” or “कोथरूडचे किती डबे”. Reloading preserves confirmed changes. The **Packing day** selector previews tomorrow with regular orders restored. Selecting Today returns to the original day’s list. The actual packing date uses Asia/Kolkata.

## How it works

- The browser captures one mic turn at a time, detects silence and sends 16 kHz PCM audio to the local container. Whisper runs on CPU through [pywhispercpp](https://github.com/absadiki/pywhispercpp) using the [multilingual base model](https://huggingface.co/ggerganov/whisper.cpp). The server processes audio in memory. It writes no recordings or transcripts to disk.
- The order handler interprets skips, extra boxes, absolute quantities, confirmations, route counts and corrections. Only a confirmed, customer-specific quantity changes the ledger. The assistant pauses the mic during speech playback. The browser displays each transcript and reply and uses an installed speech-synthesis voice when available.
- Confirmed orders and the change history stay in local browser storage, separated by customer and packing date. This prototype models one cook, one device and one lunch run. Browser storage clearing removes that device’s changes.
- The static deployment uses the browser’s speech-recognition service when supported. This mode can depend on the browser vendor’s network service. For consistent key-free local recognition on desktop, use Docker. Browser microphone access requires localhost or HTTPS.

## Checks

```sh
node --test tests/packing.test.mjs
docker compose config
```

The tests exercise the two-Neha conversation, correction, mixed-language turns, stale confirmations and the Pune date boundary.

## Pilot

The proposed first trial compares two weeks of ordinary packing with two weeks using the prototype across five kitchens. At an assumed 30 customers per kitchen that would reach about 150 customers. The targets are half as many wrong, missed or unwanted boxes per 100 requested changes and five minutes less packing-check time per lunch service. These are pilot targets, not measured outcomes.
