export function readGold(text: string) {
  const raw = text.trim();
  const amount = (/GP$/i.test(raw) ? raw.replace(/\s*GP$/i, "").replace(/,(?=\d{3}(?:,|\.|$))/g, "") : raw)
    .replace(",", ".");
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(amount)) return undefined;
  const value = Number(amount);
  return value <= 100_000 ? value : undefined;
}

export function adjustGold(gold: number, percent: number) {
  const cents = Math.round(gold * 100);
  return Math.round(cents * (10000 + Math.round(percent * 100)) / 10000) / 100;
}
