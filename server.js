require('dotenv').config();
const express = require('express');
const path = require('path');
const { saveTokens } = require('./lib/db');
const { call } = require('./lib/bitrix');
const { computeOperatorStats } = require('./lib/stats');

const app = express();
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use('/public', express.static(path.join(__dirname, 'public')));

// Простой кэш последнего расчёта, чтобы не дёргать API при каждой загрузке страницы
let lastStats = null;
let lastComputedAt = null;

/**
 * Обработчик установки локального приложения.
 * Именно этот URL (APP_BASE_URL + /install) указывается в настройках
 * приложения в Bitrix24 как "Путь обработчика".
 */
app.post('/install', (req, res) => {
  const { AUTH_ID, REFRESH_ID, member_id, DOMAIN } = req.body;

  if (!AUTH_ID || !DOMAIN) {
    return res.status(400).send('Не хватает данных установки от Bitrix24');
  }

  saveTokens(DOMAIN, {
    access_token: AUTH_ID,
    refresh_token: REFRESH_ID,
    member_id,
  });

  // Bitrix24 ожидает HTML-ответ с подключением JS SDK для завершения установки
  res.send(`
    <!DOCTYPE html>
    <html>
      <head><script src="//api.bitrix24.com/api/v1/"></script></head>
      <body>
        <p>Приложение установлено. Токены сохранены.</p>
        <script>
          if (window.BX24) { BX24.init(function(){ BX24.installFinish(); }); }
        </script>
      </body>
    </html>
  `);
});

/**
 * Discovery-эндпоинт: показывает воронки, стадии и пользовательские поля
 * сделок, чтобы вы могли скопировать нужные ID в config.js.
 * Откройте в браузере: {APP_BASE_URL}/api/discover
 */
app.get('/api/discover', async (req, res) => {
  try {
    const categories = await call('crm.dealcategory.list', {});
    const categoriesWithStages = [];

    for (const cat of categories) {
      const stages = await call('crm.dealcategory.stage.list', { id: cat.ID });
      categoriesWithStages.push({
        CATEGORY_ID: cat.ID,
        NAME: cat.NAME,
        stages: stages.map((s) => ({ STATUS_ID: s.STATUS_ID, NAME: s.NAME })),
      });
    }

    const fields = await call('crm.deal.fields', {});
    const customFields = Object.entries(fields)
      .filter(([code]) => code.startsWith('UF_CRM_'))
      .map(([code, def]) => ({ code, title: def.formLabel || def.listLabel || code }));

    res.json({ pipelines: categoriesWithStages, customFields });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * Основной эндпоинт со статистикой. Пересчитывает данные и кэширует результат.
 */
app.get('/api/stats', async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === '1';
    if (!lastStats || forceRefresh) {
      lastStats = await computeOperatorStats();
      lastComputedAt = new Date().toISOString();
    }
    res.json({ computedAt: lastComputedAt, stats: lastStats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
