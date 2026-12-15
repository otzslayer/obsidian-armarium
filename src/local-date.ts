/** 기기 시간대 기준 오늘 날짜. toISOString()은 UTC라서 한국 시간 오전 9시 전에는 어제가 된다. */
export function localToday(now: Date = new Date()): string {
	const y = now.getFullYear();
	const m = String(now.getMonth() + 1).padStart(2, "0");
	const d = String(now.getDate()).padStart(2, "0");
	return `${y}-${m}-${d}`;
}
