require('dotenv').config();
const express = require('express');
const { bot } = require('./bot');
const { initDb } = require('./db');
const { startScheduler } = require('./scheduler');

const PORT = process.env.PORT || 3000;
const BASE_URL = (process.env.BASE_URL || '').replace(/\/$/, '');
const BOT_TOKEN = process.env.BOT_TOKEN;

const app = express();
app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).send('ok');
});

app.post('/bot' + BOT_TOKEN, (req, res) => {
  res.sendStatus(200);
  try {
    bot.processUpdate(req.body);
  } catch (e) {
    // не ронять процесс при ошибке в обработке update
  }
});

async function start() {
  await initDb();
  startScheduler();

  if (BASE_URL && BOT_TOKEN) {
    try {
      await bot.setWebHook(BASE_URL + '/bot' + BOT_TOKEN);
    } catch (e) {
      // сервер всё равно поднимаем; webhook можно выставить позже
    }
  }

  app.listen(PORT, () => {});
}

start().catch(() => process.exit(1));
