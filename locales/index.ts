import arCommon from './ar/common.json';
import enCommon from './en/common.json';

export const translationResources = {
  en: {
    common: enCommon,
  },
  ar: {
    common: arCommon,
  },
} as const;
