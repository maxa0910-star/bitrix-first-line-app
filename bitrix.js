const axios = require('axios');
const { saveTokens, getTokens, getAnyDomain } = require('./db');

const CLIENT_ID = process.env.BITRIX_CLIENT_ID;
const CLIENT_SECRET = process.env.BITRIX_CLIENT_SECRET;

async function refreshToken(domain, refresh_token) {
  const url = `https://oauth.bitrix.info/oauth/token/`;
  const { data } = await axios.get(url, {
    params: {
      grant_type: 'refresh_token',
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      refresh_token,
    },
  });
  saveTokens(domain, {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    member_id: data.member_id,
  });
  return data.access_token;
}

/**
 * Вызов метода REST API Bitrix24 для сохранённого портала.
 * При истёкшем токене — автоматически обновляет его один раз и повторяет запрос.
 */
async function call(method, params = {}, { domain } = {}) {
  let row = domain ? getTokens(domain) : getAnyDomain();
  if (!row) {
    throw new Error('Нет сохранённых токенов — приложение ещё не установлено на портале');
  }

  const endpoint = `https://${row.domain}/rest/${method}`;

  const doCall = (token) =>
    axios.post(endpoint, params, { params: { auth: token } });

  try {
    const { data } = await doCall(row.access_token);
    if (data.error) throw Object.assign(new Error(data.error_description || data.error), { code: data.error });
    return data.result;
  } catch (err) {
    const isExpired = err.code === 'expired_token' || err?.response?.data?.error === 'expired_token';
    if (isExpired) {
      const newToken = await refreshToken(row.domain, row.refresh_token);
      const { data } = await doCall(newToken);
      if (data.error) throw new Error(data.error_description || data.error);
      return data.result;
    }
    throw err;
  }
}

/**
 * Постраничная выгрузка crm.deal.list (Bitrix24 отдаёт максимум 50 записей за раз).
 */
async function listAllDeals(filter, select, opts = {}) {
  let start = 0;
  let all = [];
  while (true) {
    const result = await call('crm.deal.list', {
      filter,
      select,
      start,
      order: { ID: 'ASC' },
    }, opts);
    all = all.concat(result);
    if (result.length < 50) break;
    start += 50;
  }
  return all;
}

/**
 * История стадий сделки. entityTypeId=2 — сделки (crm.deal).
 */
async function getStageHistory(dealId, opts = {}) {
  const result = await call('crm.stagehistory.list', {
    entityTypeId: 2,
    filter: { OWNER_ID: dealId },
    order: { CREATED_TIME: 'ASC' },
  }, opts);
  return result;
}

module.exports = { call, listAllDeals, getStageHistory };
