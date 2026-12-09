type TMediaNumber = number | string | null | undefined;

function parseNumericValue(value: TMediaNumber): number | null {
	const parsed = typeof value === 'number' ? value : parseFloat(value ?? '');
	return Number.isNaN(parsed) ? null : parsed;
}

export function formatScore(score: TMediaNumber): string {
	const parsed = parseNumericValue(score);
	return parsed === null ? '-' : `${parsed}/10`;
}

export function formatSpentTime(value: TMediaNumber): string {
	const parsed = parseNumericValue(value);
	return parsed === null ? '-' : `${parsed}`;
}

export function formatEpisodeProgress(watched: number, total?: number | null): string {
	return `${watched}/${total && total > 0 ? total : '?'}`;
}

export function formatTileScore(score: TMediaNumber): string | undefined {
	return Number(score) > 0 ? formatScore(score) : undefined;
}

export function formatTileDetail(progress: string | undefined, spentTime: TMediaNumber): string | undefined {
	if (progress) {
		return `Серии ${progress}`;
	}
	return Number(spentTime) > 0 ? `${formatSpentTime(spentTime)} ч` : undefined;
}
