import {useBem} from 'application/hooks';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from 'ui/Select/Select';

import ListFilterMenu from '../../ListFilterMenu';
import './item-list-toolbar.scss';

import type {IItemStatus} from '../itemData';
import type {ReactNode} from 'react';

interface IItemListToolbarProps {
	search: ReactNode,
	viewSwitch: ReactNode,
	statuses: IItemStatus[],
	activeStatuses: string[],
	onToggleStatus: (id: string, checked: boolean) => void,
	onResetStatuses: () => void,
	showSort: boolean,
	sort?: string,
	sortChoices: {value: string, label: string}[],
	onSortChange: (sort?: string) => void,
}

const DEFAULT_SORT = 'default';

export default function ItemListToolbar({
	search,
	viewSwitch,
	statuses,
	activeStatuses,
	onToggleStatus,
	onResetStatuses,
	showSort,
	sort,
	sortChoices,
	onSortChange,
}: IItemListToolbarProps) {
	const bem = useBem('item-list-toolbar');

	return (
		<div className={bem.block()}>
			<div className={bem.element('search')}>{search}</div>
			<div className={bem.element('controls')}>
				<ListFilterMenu
					label='Статус'
					resetLabel='Сбросить статусы'
					options={statuses}
					selectedIds={activeStatuses}
					onToggle={onToggleStatus}
					onReset={onResetStatuses}
				/>
				{showSort && (
					<Select
						value={sort || DEFAULT_SORT}
						onValueChange={value => onSortChange(value === DEFAULT_SORT ? undefined : value)}
					>
						<SelectTrigger
							className={bem.element('sort-button')}
							aria-label='Сортировка'
						>
							<SelectValue className={bem.element('sort-value')} />
						</SelectTrigger>
						<SelectContent className={bem.element('sort-menu')}>
							<SelectItem value={DEFAULT_SORT}>Недавно обновлённые</SelectItem>
							{sortChoices.map(choice => (
								<SelectItem
									key={choice.value}
									value={choice.value}
								>
									{choice.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)}
			</div>
			<div className={bem.element('view')}>{viewSwitch}</div>
		</div>
	);
}
