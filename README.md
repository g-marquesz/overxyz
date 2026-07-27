# overxyz

Bot de comunidade Discord em **Node.js** + **discord.js v14**, feito para o servidor [overclock.xyz](https://discord.gg/UjBb37h5qk).

UI em **Components V2** (preto / cinza / branco), comandos slash + prefixo `over!`.

---

## Destaques

- **Painel `/config`** — dashboard (bem-vindo, tickets, avisos), sistema de bloqueio, fóruns e logs
- **Tickets** — canal de texto ou tópico privado, painel com imagem, transcript **TXT + HTML** ao fechar
- **Calls privadas** — `/setcall` + `/call`, 1 call por pessoa, sem apagar ao esvaziar (só manual, painel ou 10 dias inativo)
- **Moderação** — ban com confirmação, block/unlock, clear com log, setar cargos
- **Logs** — mensagens apagadas, voz, troca de avatar, `over!clear`
- **Extras** — OCR (`over!ocr`), limpar PV do bot (`over!clearpv`), bot só entra no servidor permitido

---

## Stack

| | |
|---|---|
| Runtime | Node.js ≥ 18 |
| Lib | discord.js 14 |
| OCR | tesseract.js |
| Dados | JSON local (`data/`) |

---

## Comandos

### Slash (dono do bot)

| Comando | Função |
|---------|--------|
| `/config` | Dashboard, sistema, fóruns, avisos |
| `/setcall` | Categoria e quem pode usar `/call` |
| `/call` | Painel da call (dono ou liberados no setcall) |

### Prefixo `over!` (dono)

| Comando | Função |
|---------|--------|
| `ban` / `unban` / `infoban` | Moderação |
| `block` / `unlock` | Travar canal |
| `clear <n>` | Limpar chat + transcript nos logs |
| `clearpv` | Apagar msgs do bot no PV |
| `cargo @user @cargo` | Adicionar / remover cargo |
| `ocr` | Ler texto de imagem |
| `help` | Lista de comandos |

---

## Setup

1. Crie um app em [Discord Developer Portal](https://discord.com/developers/applications)
2. Ative **Server Members Intent** e **Message Content Intent**
3. Clone e configure:

```bash
git clone https://github.com/g-marquesz/overxyz.git
cd overxyz
cp .env.example .env
npm install
npm run deploy
npm start
```

### `.env`

```env
DISCORD_TOKEN=
CLIENT_ID=
OWNER_ID=
PREFIX=over!
ALLOWED_GUILD_ID=
```

---

## Estrutura

```
index.js              # entry (hosting / Discloud)
src/
  index.js            # client, intents, loaders
  config.js
  commands/           # slash + prefix
  handlers/           # config, tickets, call, forums…
  events/             # ready, interactions, logs…
  utils/              # store, UI V2, transcripts, guards
```

---

## Licença

MIT — use e adapte. Troque token, IDs e marca antes de colocar em produção.
