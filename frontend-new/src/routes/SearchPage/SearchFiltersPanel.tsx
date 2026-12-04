import type {ReactNode} from 'react';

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
				<span>Фильтры</span>
				<span className={bem.element('count')}>{count}</span>
			</summary>
			<div className={bem.element('content')}>
				{children}
			</div>
		</details>
	);
}
