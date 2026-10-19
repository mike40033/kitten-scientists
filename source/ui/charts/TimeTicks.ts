const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type TickUnit = {
	/**
	 * The approximate length of one step, used to pick a unit for a span.
	 */
	approximate: number;
	/**
	 * The first tick at or after `time`.
	 */
	first: (time: number) => Date;
	/**
	 * The tick after `date`.
	 */
	next: (date: Date) => Date;
	format: (date: Date) => string;
};

const pad = (value: number) => value.toString().padStart(2, "0");
const clock = (date: Date) =>
	`${pad(date.getHours())}:${pad(date.getMinutes())}`;
const dayAndMonth = (date: Date) =>
	date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
const monthAndYear = (date: Date) =>
	date.toLocaleDateString(undefined, { month: "short", year: "numeric" });

const startOfDay = (time: number) => {
	const date = new Date(time);
	date.setHours(0, 0, 0, 0);
	return date;
};

/**
 * Steps shorter than a day, aligned to local midnight, so labels land on
 * round clock times. A tick at midnight shows the date instead.
 */
const withinDay = (step: number, withSeconds = false): TickUnit => ({
	approximate: step,
	first: (time) => {
		const midnight = startOfDay(time).getTime();
		return new Date(midnight + Math.ceil((time - midnight) / step) * step);
	},
	format: (date) =>
		date.getHours() === 0 && date.getMinutes() === 0 && date.getSeconds() === 0
			? dayAndMonth(date)
			: withSeconds
				? `${clock(date)}:${pad(date.getSeconds())}`
				: clock(date),
	next: (date) => {
		const next = new Date(date.getTime() + step);
		// Re-align after daylight saving time changes.
		const midnight = startOfDay(next.getTime()).getTime();
		return new Date(
			midnight + Math.round((next.getTime() - midnight) / step) * step,
		);
	},
});

const days = (count: number): TickUnit => ({
	approximate: count * DAY,
	first: (time) => {
		const date = startOfDay(time);
		if (date.getTime() < time) date.setDate(date.getDate() + 1);
		return date;
	},
	format: dayAndMonth,
	next: (date) => {
		const next = new Date(date);
		next.setDate(next.getDate() + count);
		return next;
	},
});

const months = (count: number): TickUnit => ({
	approximate: count * 30 * DAY,
	first: (time) => {
		const date = startOfDay(time);
		date.setDate(1);
		while (date.getTime() < time || date.getMonth() % count !== 0) {
			date.setMonth(date.getMonth() + 1);
		}
		return date;
	},
	format: monthAndYear,
	next: (date) => {
		const next = new Date(date);
		next.setMonth(next.getMonth() + count);
		return next;
	},
});

const years = (count: number): TickUnit => ({
	approximate: count * 365 * DAY,
	first: (time) => {
		const date = startOfDay(time);
		date.setMonth(0, 1);
		while (date.getTime() < time || date.getFullYear() % count !== 0) {
			date.setFullYear(date.getFullYear() + 1);
		}
		return date;
	},
	format: (date) => String(date.getFullYear()),
	next: (date) => {
		const next = new Date(date);
		next.setFullYear(next.getFullYear() + count);
		return next;
	},
});

const UNITS: Array<TickUnit> = [
	withinDay(SECOND, true),
	withinDay(2 * SECOND, true),
	withinDay(5 * SECOND, true),
	withinDay(10 * SECOND, true),
	withinDay(30 * SECOND, true),
	withinDay(MINUTE),
	withinDay(2 * MINUTE),
	withinDay(5 * MINUTE),
	withinDay(10 * MINUTE),
	withinDay(15 * MINUTE),
	withinDay(30 * MINUTE),
	withinDay(HOUR),
	withinDay(2 * HOUR),
	withinDay(3 * HOUR),
	withinDay(6 * HOUR),
	withinDay(12 * HOUR),
	days(1),
	days(2),
	days(7),
	days(14),
	months(1),
	months(3),
	months(6),
	years(1),
	years(2),
	years(5),
	years(10),
	years(25),
	years(50),
	years(100),
];

/**
 * Ticks for a wall clock axis between `from` and `to`, at round local times,
 * labelled to suit the span: clock times for short spans, then dates, months
 * and years.
 */
export const timeTicks = (
	from: number,
	to: number,
	maxTicks: number,
): Array<{ time: number; label: string }> => {
	const span = Math.max(1, to - from);
	const unit =
		UNITS.find((candidate) => span / candidate.approximate <= maxTicks) ??
		UNITS[UNITS.length - 1];
	const ticks: Array<{ time: number; label: string }> = [];
	for (
		let date = unit.first(from);
		date.getTime() <= to && ticks.length <= maxTicks * 2;
		date = unit.next(date)
	) {
		ticks.push({ label: unit.format(date), time: date.getTime() });
	}
	return ticks;
};

/**
 * A timestamp for the tooltip. Includes the date once the history spans more
 * than a day, so hovering is unambiguous.
 */
export const formatTimestamp = (time: number, span: number) => {
	const date = new Date(time);
	const text = `${clock(date)}:${pad(date.getSeconds())}`;
	return span < DAY ? text : `${dayAndMonth(date)} ${text}`;
};
