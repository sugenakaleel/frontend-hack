export function optionQuestion(roles: readonly string[], language: 'en' | 'ar'): string {
  const ar = language === 'ar';
  const choices = roles.map((role, i) => `${(i + 1).toLocaleString(ar ? 'ar-EG' : 'en')} (${role})`);
  const last = choices.pop();
  const ordered = choices.join(ar ? '، ' : ', ') + (ar ? ' أم ' : ' or ') + last;
  return ar ? `أي خيار تود استكشافه في المحادثة: ${ordered}؟` : `Which option would you like to explore in chat: ${ordered}?`;
}
