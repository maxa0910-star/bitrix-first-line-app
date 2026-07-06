// ВАЖНО: значения ниже — placeholder'ы. После установки приложения
// откройте /api/discover (см. README) и подставьте реальные значения
// из вашего портала.

module.exports = {
  // Коды пользовательских полей сделки (crm.deal.fields), которые
  // заполняются при прохождении стадии "Лид квалифицирован"
  fields: {
    qualifiedByMasha: 'UF_CRM_QUALIFIED_MASHA',   // <-- заменить на реальный код поля "Квалифицирована Марией"
    qualifiedByVika: 'UF_CRM_QUALIFIED_VIKA',     // <-- заменить на реальный код поля "Квалифицирована Викторией"
  },

  // Операторы первой линии
  operators: [
    { key: 'masha', label: 'Мария', field: 'qualifiedByMasha' },
    { key: 'vika', label: 'Виктория', field: 'qualifiedByVika' },
  ],

  // ID воронок (CATEGORY_ID). 0 обычно означает воронку по умолчанию.
  pipelines: {
    firstLine: null,   // <-- CATEGORY_ID воронки "Первая линия"
    mainSales: null,   // <-- CATEGORY_ID воронки "Основная воронка продаж"
    individuals: null, // <-- CATEGORY_ID воронки "Физические лица"
  },

  // STATUS_ID стадии "Лид квалифицирован" (полный код вида "C{id}:NEW" или "C{id}:UC_XXXXX")
  qualificationStageId: null, // <-- заполнить после дискавери

  // STATUS_ID стадий-неудач по каждой воронке, где они встречаются.
  // Ключ — произвольное название, значение — массив полных STATUS_ID.
  failStageIds: [
    // 'C{id}:JUNK',       // Спам
    // 'C{id}:UC_XXXXXX',  // Нецелевой
    // 'C{id}:UC_YYYYYY',  // Почта (уведомление)
  ],
};
