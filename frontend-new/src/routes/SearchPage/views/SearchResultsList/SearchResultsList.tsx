import {useBem} from 'application/hooks';

import SearchResult from '../SearchResult';
import type {ISearchResultData} from '../searchTypes';

import './search-results-list.scss';

interface ISearchResultsListProps {
	results: ISearchResultData[];
	emptyText: string;
	hidden?: boolean;
	compact?: boolean;
}

export default function SearchResultsList({results, hidden, emptyText, compact}: ISearchResultsListProps) {
	const bem = useBem('search-results-list');

	if (results.length === 0) {
		return <p hidden={hidden} className={bem.element('empty')}>{emptyText}</p>;
	}

	return (
		<ul hidden={hidden} className={bem.block({posters: !compact})} aria-label='Результаты поиска'>
			{results.map(result => (
				<SearchResult key={result.id} result={result} />
			))}
		</ul>
	);
}
