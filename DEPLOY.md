# Деплой на Render за 5 минут

## Шаг 1. Репозиторий на GitHub

1. Зайди на [github.com](https://github.com) → **New repository**.
2. Название любое (например `praise-bot`), создай репозиторий **без** README.
3. В папке проекта в терминале выполни:

```bash
cd "/Users/vladimir/Desktop/Новая папка"
git init
git add .
git commit -m "Initial"
git branch -M main
git remote add origin https://github.com/ТВОЙ_ЛОГИН/ИМЯ_РЕПОЗИТОРИЯ.git
git push -u origin main
```

(Подставь свой логин и имя репозитория. Если попросит пароль — используй [Personal Access Token](https://github.com/settings/tokens) вместо пароля.)

## Шаг 2. База данных на Render

1. Зайди на [dashboard.render.com](https://dashboard.render.com) → **New** → **PostgreSQL**.
2. Имя: `praise-bot-db`, регион выбери ближайший → **Create Database**.
3. В карточке базы открой **Info** и скопируй **Internal Database URL** (нужен для веб-сервиса на Render).

## Шаг 3. Web Service на Render

1. **New** → **Web Service**.
2. Подключи GitHub и выбери репозиторий с ботом.
3. Имя: `praise-bot` (или любое). Регион — тот же, что у БД.
4. **Build Command:** `npm install`  
   **Start Command:** `npm start`
5. **Environment** — добавь переменные:

| Key | Value |
|-----|--------|
| `BOT_TOKEN` | `8407345809:AAHIrp8gHc5ZyrDTSdTBDpUs-xpJQ3AwDIE` |
| `DATABASE_URL` | вставь **Internal Database URL** из шага 2 |
| `ADMIN_TELEGRAM_ID` | твой Telegram ID (из [@userinfobot](https://t.me/userinfobot)) |
| `BASE_URL` | пока оставь пустым |

6. Нажми **Create Web Service**. Дождись первого деплоя.
7. Вверху страницы появится URL вида `https://praise-bot-xxxx.onrender.com`. **Скопируй его**.
8. Открой **Environment** снова → измени `BASE_URL`: вставь этот URL (без слэша в конце), например `https://praise-bot-xxxx.onrender.com`.
9. Сохрани. Render перезапустит сервис — webhook установится автоматически.

## Шаг 4. Пинг для 24/7 (бесплатный план)

Чтобы сервис не засыпал:

- Зайди на [cron-job.org](https://cron-job.org) или [uptimerobot.com](https://uptimerobot.com).
- Создай задачу: раз в 5–10 минут открывать URL:  
  `https://ТВОЙ-URL.onrender.com/health`

После этого бот будет работать 24/7.
