import type {ReactNode} from 'react';
import {LuChevronDown, LuSlidersHorizontal} from 'react-icons/lu';

import {useBem} from 'application/hooks';

import './search-filters.scss';

interface ISearchFiltersPanelProps {
	count: ReactNode;
	children: ReactNode;
	onToggle?: (isOpen: boolean) => void;
}

export default function SearchFiltersPanel({count, children, onToggle}: ISearchFiltersPanelProps) {
	const bem = useBem('search-filters');

	return (
		<details className={bem.block()} onToggle={event => onToggle?.(event.currentTarget.open)}>
			<summary className={bem.element('summary')}>
				<LuSlidersHorizontal className={bem.element('icon')} aria-hidden='true' />
				<span>Фильтры</span>
				<span className={bem.element('count')}>{count}</span>
				<LuChevronDown className={bem.element('chevron')} aria-hidden='true' />
			</summary>
			<div className={bem.element('content')}>
				{children}
			</div>
		</details>
	);
}
