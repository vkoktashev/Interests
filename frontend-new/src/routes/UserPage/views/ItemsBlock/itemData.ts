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
