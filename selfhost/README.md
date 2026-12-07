# RaidScout на своём сервере

Сборка RaidScout для клана без подписок (`VITE_SELF_HOSTED=true`): нет трайла, оплаты, цен,
отметок Pro, рекламной главной и юридических страниц сервиса — сайт открывается сразу на входе.
Интерфейс на русском и английском, добавлена самоотметка на рейде по коду.

## Языки

Переключатель **RU | EN** — в шапке и на странице входа. Без выбора язык берётся из браузера
(русский браузер — русский интерфейс), выбор запоминается в браузере (`localStorage`, ключ `dkp-lang`).

Как устроено: английский текст в коде — это ключ, `tr("Add Boss")` возвращает перевод из
`src/i18n/ru.ts` или сам ключ, если перевода нет. Подстановки пишутся `{name}`; для чисел есть
формы «1 босс / 2 босса / 5 боссов» (`{ _n, one, few, many }` в `ru.ts`).

После обновления из исходного репозитория RaidScout новые надписи будут английскими. Чтобы их
перевести:

```powershell
node selfhost/tools/i18n_wrap.mjs --dry новые.json
```

```powershell
node selfhost/tools/i18n_wrap.mjs --write
```

`--dry` показывает, что будет обёрнуто в `tr()`, `--write` правит файлы. Затем добавить
переводы новых ключей в `src/i18n/ru.ts`. Где отформатированная дата потом разбирается кодом,
локаль закреплена как `"en-US" /* fixed: ... */` — скрипт её не трогает.

## Отметка по коду

1. РЛ (owner/moderator сервера) после убийства босса открывает карточку босса → **Отметка**
   (Check-in) → **Открыть отметку** (Open check-in). Появляется код из 6 символов, по умолчанию
   живёт 10 минут (5/10/15/30).
2. РЛ говорит код в игре или в голосовом.
3. Игрок заходит на сайт → **Отметиться** (Check in) в шапке (или `/checkin?code=XXXXXX`) →
   вводит код. Его персонаж попадает в посещаемость этого убийства, очки начисляются сразу.

Условия и ограничения:

- аккаунт игрока должен быть привязан к персонажу (заявка через **Привязать свой профиль** /
  Claim your existing profile, её принимает офицер) — иначе сайт скажет, что персонаж не привязан;
- 10 неверных кодов за 10 минут — пауза для этого аккаунта;
- повторная отметка ничего не меняет, очки не дублируются;
- в панели РЛ видно, кто отметился кодом, а кого добавил офицер; новый код закрывает старый;
- каждая отметка пишется в журнал аудита.

Серверная часть — `supabase/migrations/20261207000000_checkin_codes.sql`.

## Что в этой папке

| Путь | Что это |
|---|---|
| `db/schema.sql` | вся схема public: таблицы, функции, RLS, триггеры, realtime (включая отметку по коду) |
| `db/storage.sql` | бакеты Storage и политики `storage.objects` |
| `e2e/checkin.e2e.cjs` | сквозная проверка: офицер, босс, убийство, привязка игрока, отметка по коду, очки |
| `tools/bundle_functions.mjs` | сборка Edge Functions в файлы без внешних импортов (для сервера без интернета) |
| `tools/i18n_wrap.mjs` | оборачивает надписи интерфейса в `tr()` для перевода (после обновлений из исходного репозитория) |

Почему `schema.sql`, а не `supabase/migrations`: история миграций в исходном репозитории на
чистой базе не воспроизводится (часть таблиц создавалась вручную в панели Supabase).
`schema.sql` собран из прод-снимка схемы автора и всех последующих миграций и проверен
на чистой базе. Новые миграции из исходного репозитория (новее `20261207000000`) применять
поверх него вручную через `psql`.

## Установка

Нужно: Supabase (self-hosted через Docker или Supabase CLI), Node 20+.

1. **База.** На пустой Supabase:

   ```bash
   psql "$DB_URL" -X -1 -v ON_ERROR_STOP=1 -f selfhost/db/schema.sql
   psql "$DB_URL" -X -1 -v ON_ERROR_STOP=1 -f selfhost/db/storage.sql
   ```

2. **Edge Functions.** Нужны как минимум `get-boss-guilds`, `get-leaderboard`, `get-attendance`,
   `get-member-kills`, `get-snapshots`; для восстановления пароля — `send-password-reset`.
   Секреты:
   - `ALLOWED_ORIGINS` — адрес сайта через запятую, например `https://dkp.example.com`;
   - `BREVO_API_KEY` — только для писем (восстановление пароля, подтверждение email);
   - Discord, PayPal и OpenAI не нужны.

   Если у контейнера функций нет выхода в интернет, сначала соберите их:

   ```bash
   npm ci
   node selfhost/tools/bundle_functions.mjs /path/to/supabase/functions
   ```

3. **Auth.** `site_url` и redirect URLs — адрес сайта. Подтверждение email включать только
   вместе с настроенной почтой (SMTP в Supabase Auth).

4. **Сайт.** Статика, раздаётся любым веб-сервером с fallback на `index.html`:

   ```bash
   VITE_SUPABASE_URL=https://api.dkp.example.com \
   VITE_SUPABASE_PUBLISHABLE_KEY=<anon/publishable key> \
   VITE_SELF_HOSTED=true \
   npm run build
   ```

   Результат — папка `dist/`.

## Запуск на Windows для проверки

Нужно: Node.js 20+ и Docker Desktop. Дальше двойной щелчок по файлам в `selfhost\windows\`:

| Файл | Что делает |
|---|---|
| `start.cmd` | ставит зависимости и Supabase CLI, поднимает Supabase в Docker, при первом запуске загружает схему, собирает и запускает функции, открывает сайт http://localhost:5173 |
| `stop.cmd` | останавливает сайт, функции и Supabase; данные базы сохраняются |
| `check.cmd` | автотест из раздела «Проверка» на запущенном сайте |

Первый запуск долгий: Docker качает несколько гигабайт образов. Окно `start.cmd` держит сайт,
функции работают в свёрнутом окне «DKP functions». Рабочая папка Supabase —
`%LOCALAPPDATA%\dkp-local`: путь без кириллицы нужен, чтобы Docker смонтировал функции.

## Проверка

На работающем экземпляре (создаёт новых пользователей с уникальными адресами, можно
запускать повторно; нужен Playwright):

```bash
BASE_URL=http://127.0.0.1:5173 node selfhost/e2e/checkin.e2e.cjs
```

Должно закончиться строкой `PASS`. Скрипт рассчитан на отключённое подтверждение email.

## Локальный запуск для разработки

Supabase поднимается из отдельной папки: в `supabase/` репозитория лежат старые миграции,
и `supabase start` внутри репозитория попытается их применить. Supabase CLI в зависимостях
проекта нет, он ставится в ту же отдельную папку.

```bash
DB=postgresql://postgres:postgres@127.0.0.1:54322/postgres
mkdir ../rs-local && cd ../rs-local
npm install --prefix cli supabase@2.122.1
SB=$PWD/cli/node_modules/.bin/supabase
$SB init
$SB start -x studio,imgproxy,logflare,vector,supavisor
psql $DB -X -1 -v ON_ERROR_STOP=1 -f ../raidscout/selfhost/db/schema.sql
psql $DB -X -1 -v ON_ERROR_STOP=1 -f ../raidscout/selfhost/db/storage.sql
node ../raidscout/selfhost/tools/bundle_functions.mjs supabase/functions
echo "ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173" > supabase/functions/.env
$SB functions serve --no-verify-jwt --env-file supabase/functions/.env
```

В `supabase/config.*` этой папки поставьте `site_url = "http://localhost:5173"`.
Затем в репозитории:

```bash
cp .env.example .env.local   # URL и publishable key из `supabase status`, VITE_SELF_HOSTED=true
npm run dev
```

Если `supabase start` не может скачать образы с `public.ecr.aws`, задайте
`SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`.
