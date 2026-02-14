require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const { pool } = require('./db');

const token = process.env.BOT_TOKEN;
const adminId = process.env.ADMIN_TELEGRAM_ID ? String(process.env.ADMIN_TELEGRAM_ID) : '';

const bot = new TelegramBot(token, { polling: false });

function isAdmin(telegramId) {
  return adminId && String(telegramId) === adminId;
}

bot.onText(/\/start/, async (msg) => {
  const chatId = msg.chat.id;
  const telegramId = msg.from.id;
  const name = msg.from.first_name || msg.from.username || '';

  try {
    const isLeader = telegramId === Number(adminId) || String(telegramId) === adminId;
    const res = await pool.query(
      'INSERT INTO users (telegram_id, name, role, is_leader) VALUES ($1, $2, $3, $4) ON CONFLICT (telegram_id) DO UPDATE SET name = EXCLUDED.name, is_leader = EXCLUDED.is_leader RETURNING id, is_leader',
      [telegramId, name, '', isLeader]
    );
    const isLeaderRes = res.rows[0] && res.rows[0].is_leader;
    await bot.sendMessage(chatId, isLeaderRes ? 'Добро пожаловать, руководитель!' : 'Вы зарегистрированы.');
  } catch (e) {
    await bot.sendMessage(chatId, 'Ошибка регистрации.');
  }
});

bot.onText(/\/create (.+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  if (!isAdmin(msg.from.id)) {
    await bot.sendMessage(chatId, 'Команда только для руководителя.');
    return;
  }

  const parts = match[1].trim().split(/\s+/);
  if (parts.length < 3) {
    await bot.sendMessage(chatId, 'Формат: /create 2026-02-20 19:00 Вторник');
    return;
  }

  const dateStr = parts[0];
  const timeStr = parts[1];
  const type = parts.slice(2).join(' ');
  const serviceDate = new Date(dateStr + 'T' + timeStr + ':00');

  if (isNaN(serviceDate.getTime())) {
    await bot.sendMessage(chatId, 'Неверная дата или время.');
    return;
  }

  try {
    const res = await pool.query(
      'INSERT INTO services (service_date, type, description) VALUES ($1, $2, $3) RETURNING id',
      [serviceDate, type, '']
    );
    await bot.sendMessage(chatId, 'Служение создано. ID: ' + res.rows[0].id);
  } catch (e) {
    await bot.sendMessage(chatId, 'Ошибка создания служения.');
  }
});

bot.onText(/\/assign (\d+) (\d+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  if (!isAdmin(msg.from.id)) {
    await bot.sendMessage(chatId, 'Команда только для руководителя.');
    return;
  }

  const serviceId = parseInt(match[1], 10);
  const targetTelegramId = parseInt(match[2], 10);

  try {
    const userRes = await pool.query('SELECT id FROM users WHERE telegram_id = $1', [targetTelegramId]);
    if (!userRes.rows.length) {
      await bot.sendMessage(chatId, 'Пользователь с таким telegram_id не найден.');
      return;
    }
    const userId = userRes.rows[0].id;

    const assignRes = await pool.query(
      'INSERT INTO assignments (service_id, user_id, status) VALUES ($1, $2, $3) RETURNING id',
      [serviceId, userId, 'pending']
    );
    const assignmentId = assignRes.rows[0].id;

    const serviceRes = await pool.query('SELECT service_date, type FROM services WHERE id = $1', [serviceId]);
    const service = serviceRes.rows[0];
    if (!service) {
      await bot.sendMessage(chatId, 'Служение не найдено.');
      return;
    }

    const text = `Вас назначили на служение: ${service.service_date.toLocaleString('ru-RU')} (${service.type}). Подтвердите участие:`;
    const keyboard = {
      inline_keyboard: [
        [{ text: '✅ Подтвердить', callback_data: 'assign_confirm_' + assignmentId }],
        [{ text: '❌ Отказаться', callback_data: 'assign_decline_' + assignmentId }]
      ]
    };

    await bot.sendMessage(targetTelegramId, text, { reply_markup: keyboard });
    await bot.sendMessage(chatId, 'Назначение отправлено.');
  } catch (e) {
    await bot.sendMessage(chatId, 'Ошибка назначения.');
  }
});

bot.on('callback_query', async (query) => {
  const data = query.data;
  const chatId = query.message.chat.id;
  const messageId = query.message.message_id;

  if (!data.startsWith('assign_')) {
    await bot.answerCallbackQuery(query.id);
    return;
  }

  const parts = data.split('_');
  const action = parts[1];
  const assignmentId = parseInt(parts[2], 10);

  const status = action === 'confirm' ? 'confirmed' : 'declined';

  try {
    await pool.query('UPDATE assignments SET status = $1 WHERE id = $2', [status, assignmentId]);
    await bot.answerCallbackQuery(query.id);
    await bot.editMessageText('Статус обновлён: ' + status, {
      chat_id: chatId,
      message_id: messageId
    });
  } catch (e) {
    await bot.answerCallbackQuery(query.id, { text: 'Ошибка' });
  }
});

bot.onText(/\/schedule/, async (msg) => {
  const chatId = msg.chat.id;

  try {
    const res = await pool.query(
      `SELECT s.id, s.service_date, s.type,
        (SELECT json_agg(json_build_object('name', u.name, 'status', a.status))
         FROM assignments a JOIN users u ON u.id = a.user_id WHERE a.service_id = s.id) AS participants
       FROM services s
       WHERE s.service_date >= NOW()
       ORDER BY s.service_date ASC
       LIMIT 10`
    );

    if (!res.rows.length) {
      await bot.sendMessage(chatId, 'Ближайших служений нет.');
      return;
    }

    let text = '';
    for (const row of res.rows) {
      const date = new Date(row.service_date).toLocaleString('ru-RU');
      text += `📅 ${date} — ${row.type || ''}\nID: ${row.id}\n`;
      if (row.participants && row.participants.length) {
        for (const p of row.participants) {
          const icon = p.status === 'confirmed' ? '✅' : p.status === 'declined' ? '❌' : '⏳';
          text += `  ${icon} ${p.name || '—'} (${p.status})\n`;
        }
      } else {
        text += '  Участники не назначены\n';
      }
      text += '\n';
    }
    await bot.sendMessage(chatId, text.trim());
  } catch (e) {
    await bot.sendMessage(chatId, 'Ошибка загрузки расписания.');
  }
});

module.exports = { bot };
