const { listAllDeals, getStageHistory } = require('./bitrix');
const config = require('../config');

/**
 * Определяет исход одной сделки по её истории стадий:
 * 'success' | 'fail' | 'pending'
 *
 * success  — после стадии "Лид квалифицирован" сделка прошла ЕЩЁ хотя бы одну
 *            стадию (в любой из трёх воронок) и ни разу не попала в fail-стадии.
 * fail     — после квалификации сделка в какой-то момент попала в
 *            "Спам"/"Нецелевой"/"Почта(уведомление)".
 * pending  — квалифицирована, но пока стоит на месте (ещё не переместилась
 *            дальше и не провалилась) — в статистику не идёт.
 */
function classifyDeal(stageHistory) {
  const qualIndex = stageHistory.findIndex(
    (h) => h.STAGE_ID === config.qualificationStageId
  );

  if (qualIndex === -1) {
    // Поле оператора заполнено, но самого события квалификации в истории нет
    // (возможно, стадия была задана вручную без прохождения воронки) — pending
    return 'pending';
  }

  const after = stageHistory.slice(qualIndex + 1);

  const failed = after.some((h) => config.failStageIds.includes(h.STAGE_ID));
  if (failed) return 'fail';

  const movedFurther = after.some((h) => h.STAGE_ID !== config.qualificationStageId);
  if (movedFurther) return 'success';

  return 'pending';
}

async function computeOperatorStats() {
  const results = {};

  for (const op of config.operators) {
    const fieldCode = config.fields[op.field];

    const deals = await listAllDeals(
      { [`!${fieldCode}`]: '' }, // поле заполнено (не пустое)
      ['ID', fieldCode]
    );

    let success = 0, fail = 0, pending = 0;
    const details = [];

    for (const deal of deals) {
      const history = await getStageHistory(deal.ID);
      const outcome = classifyDeal(history);
      if (outcome === 'success') success++;
      else if (outcome === 'fail') fail++;
      else pending++;
      details.push({ dealId: deal.ID, outcome });
    }

    const total = success + fail;
    results[op.key] = {
      label: op.label,
      totalQualified: deals.length,
      success,
      fail,
      pending,
      qualityRate: total > 0 ? Math.round((success / total) * 1000) / 10 : null, // %
      details,
    };
  }

  return results;
}

module.exports = { computeOperatorStats, classifyDeal };
