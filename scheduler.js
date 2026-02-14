const cron = require('node-cron');
const { pool } = require('./db');
const { bot } = require('./bot');

function startScheduler() {
  cron.schedule('0 9 * * *', async () => {
    try {
      const now = new Date();
      const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      const res = await pool.query(
        `SELECT a.id, a.user_id, s.service_date, s.type, u.telegram_id
         FROM assignments a
         JOIN services s ON s.id = a.service_id
         JOIN users u ON u.id = a.user_id
         WHERE a.status = 'pending'
           AND s.service_date >= $1
           AND s.service_date <= $2`,
        [now, in24h]
      );

      for (const row of res.rows) {
        const dateStr = new Date(row.service_date).toLocaleString('ru-RU');
        await bot.sendMessage(
          row.telegram_id,
          `Напоминание: завтра служение ${dateStr} (${row.type || ''}). Подтвердите участие в боте.`
        );
      }
    } catch (e) {
      // ignore
    }
  });
}

module.exports = { startScheduler };
