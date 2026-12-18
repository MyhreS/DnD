/** The dash is always presentation, including in pasted codes. */
export function formatCampaignCode(value: string) {
  const code = value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase();
  return code.length < 3 ? code : code.slice(0, 3) + "-" + code.slice(3);
}

export function editCampaignCode(previous: string, value: string, cursor: number) {
  // Backspacing across the separator must delete a real character.
  if (previous.length === 4 && value === previous.slice(0, 3)) return { code: value.slice(0, 2), cursor: 2 };
  const code = formatCampaignCode(value);
  return { code, cursor: Math.min(code.length, formatCampaignCode(value.slice(0, cursor)).length) };
}
