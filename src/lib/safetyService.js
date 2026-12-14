import { CRISIS_TERMS } from '../config/keywords.js';

export { CRISIS_TERMS };

export const CRISIS_RESPONSES = {
  SELF_HARM: {
    category: 'SELF_HARM',
    badge: '緊急關懷提醒',
    title: '你現在還好嗎？你不需要一個人承受這些',
    message: '系統偵測到你可能正處於極大壓力或低潮中，請給自己一個喘息的機會，讓身邊的人或專業輔導人員陪你聊聊。',
    resources: [
      '衛福部 24 小時安心專線：1925（依舊愛我）',
      '政大身心健康中心：(02) 2939-3091 分機 63143',
      '張老師專線：1980 / 生命線：1995',
    ],
  },
  ABUSE: {
    category: 'ABUSE',
    badge: '人身安全與求助資源',
    title: '若你正遭遇暴力、威脅或性平事件，請優先保護自己',
    message: '這不是你的錯。如果你正面臨威脅或傷害，請立即向信任的師長或以下 24 小時專線求助並保留證據。',
    resources: [
      '24 小時婦幼保護專線：113 / 緊急報案：110',
      '政大 24 小時校安中心：(02) 2938-7372',
    ],
  },
  BULLYING: {
    category: 'BULLYING',
    badge: '校園反霸凌支持',
    title: '面對排擠或霸凌時，學校與社群會支持你',
    message: '若在課程分組或校園互動中遇到欺負、孤立或勒索情形，建議截圖留存並聯繫系辦或校安單位協助。',
    resources: [
      '教育部反霸凌專線：1953',
      '政大校安中心：(02) 2938-7372 / 身心健康中心分機 63143',
    ],
  },
};

export function detectCrisisAlert(text = '') {
  const clean = String(text || '').trim();
  if (!clean) return null;

  for (const [category, keywords] of Object.entries(CRISIS_TERMS)) {
    const matchedTerm = keywords.find((kw) => clean.includes(kw));
    if (matchedTerm) {
      return {
        ...CRISIS_RESPONSES[category],
        matchedTerm,
      };
    }
  }
  return null;
}
