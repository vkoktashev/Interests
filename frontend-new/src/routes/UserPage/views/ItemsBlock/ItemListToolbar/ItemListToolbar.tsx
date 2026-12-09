import {LuChevronDown} from 'react-icons/lu';

import {useBem} from 'application/hooks';
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from 'ui/DropdownMenu/DropdownMenu';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from 'ui/Select/Select';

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
	const statusLabel = activeStatuses.length ? `Статус · ${activeStatuses.length}` : 'Статус';

	return (
		<div className={bem.block()}>
			<div className={bem.element('search')}>{search}</div>
			<div className={bem.element('controls')}>
				<DropdownMenu>
					<DropdownMenuTrigger className={bem.element('status-button', {active: activeStatuses.length > 0})}>
						{statusLabel}
						<LuChevronDown aria-hidden='true' />
					</DropdownMenuTrigger>
					<DropdownMenuContent align='start'>
						{statuses.map(status => (
							<DropdownMenuCheckboxItem
								key={status.id}
								checked={activeStatuses.includes(status.id)}
								onCheckedChange={checked => onToggleStatus(status.id, checked)}
								onSelect={event => event.preventDefault()}
							>
								{status.label}
							</DropdownMenuCheckboxItem>
						))}
						{activeStatuses.length > 0 && (
							<>
								<DropdownMenuSeparator />
								<DropdownMenuItem onSelect={onResetStatuses}>Сбросить статусы</DropdownMenuItem>
							</>
						)}
					</DropdownMenuContent>
				</DropdownMenu>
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
