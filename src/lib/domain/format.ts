export function formatKes(kes: number): string {
  return `KES ${kes.toLocaleString("en-KE")}`;
}

/** Accepts 07.., 01.., 2547.. or +2547.. and returns +254XXXXXXXXX. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, "");
  const m = digits.match(/^(?:\+?254|0)?([17]\d{8})$/);
  return m ? `+254${m[1]}` : null;
}

export function displayPhone(phone: string): string {
  return phone.replace(/^\+254/, "0").replace(/^(\d{4})(\d{3})(\d{3})$/, "$1 $2 $3");
}
