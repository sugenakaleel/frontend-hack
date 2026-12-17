export type AppLanguage = 'en' | 'ar';
export type TextDirection = 'ltr' | 'rtl';
export type FlexRowDirection = 'row' | 'row-reverse';

export interface AppLocaleMetadata {
  readonly language: AppLanguage;
  readonly localeTag: 'en-AE' | 'ar-AE';
  readonly direction: TextDirection;
  readonly isRTL: boolean;
  readonly rowDirection: FlexRowDirection;
  readonly textAlignStart: 'left' | 'right';
  readonly textAlignEnd: 'left' | 'right';
}
