export interface IItemField {
	key: string,
	label: string,
}

export interface IItemStatus {
	id: string,
	label: string,
}

export type TItemSortField = 'name' | 'score' | 'spent_time';

export interface IItemData {
	key: string,
	name: string,
	link?: string,
	poster?: string,
	status?: string,
	score?: number | string | null,
	spent_time?: number | string | null,
	progress?: string,
	review?: string,
	game_status?: string | null,
}

function parseNumericValue(value: unknown): number | null {
	if (typeof value === 'number') {
		return Number.isNaN(value) ? null : value;
	}
	const parsed = parseFloat(String(value ?? ''));
	return Number.isNaN(parsed) ? null : parsed;
}

export function formatScore(score: IItemData['score']): string {
	const parsed = parseNumericValue(score);
	return parsed === null ? '-' : `${parsed}/10`;
}

export function formatSpentTime(value: IItemData['spent_time']): string {
	const parsed = parseNumericValue(value);
	return parsed === null ? '-' : `${parsed}`;
}
