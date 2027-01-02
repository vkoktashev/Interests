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

import './list-filter-menu.scss';

interface IListFilterMenuProps {
	label: string,
	resetLabel: string,
	options: {id: string, label: string}[],
	selectedIds: string[],
	onToggle: (id: string, checked: boolean) => void,
	onReset: () => void,
}

export default function ListFilterMenu({label, resetLabel, options, selectedIds, onToggle, onReset}: IListFilterMenuProps) {
	const bem = useBem('list-filter-menu');
	const hasSelection = selectedIds.length > 0;

	return (
		<DropdownMenu>
			<DropdownMenuTrigger className={bem.block({active: hasSelection})}>
				{hasSelection ? `${label} · ${selectedIds.length}` : label}
				<LuChevronDown data-slot='trigger-chevron' aria-hidden='true' />
			</DropdownMenuTrigger>
			<DropdownMenuContent align='start'>
				{options.map(option => (
					<DropdownMenuCheckboxItem
						key={option.id}
						checked={selectedIds.includes(option.id)}
						onCheckedChange={checked => onToggle(option.id, checked)}
						onSelect={event => event.preventDefault()}
					>
						{option.label}
					</DropdownMenuCheckboxItem>
				))}
				{hasSelection && (
					<>
						<DropdownMenuSeparator />
						<DropdownMenuItem onSelect={onReset}>{resetLabel}</DropdownMenuItem>
					</>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
