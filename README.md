# DISCORGPT Open Source Foundation

Build your own AI-powered Discord server & self-healing bot platform using the official open-source stack from **DISCORGPT** (`discorgpt.pages.dev`).

## What Is Open Source Here
- **Multi-Model Open Source AI Router** (`server/ai.ts`): Supports Ollama, LiteLLM, OpenRouter, and Hugging Face (Llama 3.3 70B, Qwen 2.5 Coder 32B, DeepSeek R1, Mistral Large, Gemma 3).
- **Discord REST & Gateway Engine** (`server/discord-engine.ts`): Real guild category, channel, role, embed, and Discord.js v14 slash command deployment with zero-timeout `deferReply()` guards and Ed25519 signature verification.
- **Core Schema & Validation** (`src/lib/discorgpt.ts`): Guild blueprint schemas, AST bot validator, prompt sanitizer, and OAuth invite builder.

> Note: Hosted DISCORGPT cloud billing, account moderation, and multi-tenant secret vaults remain proprietary on the official hosted platform.

## Quick Start
```bash
git clone https://github.com/shann-12/discorgpt-open-source.git
cd discorgpt-open-source
npm install
cp .env.example .env
```
