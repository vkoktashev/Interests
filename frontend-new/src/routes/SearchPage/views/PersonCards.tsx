import React, {useMemo} from 'react';
import SearchResultsList from './SearchResultsList';
import {mapPersonToSearchResult} from './searchMappers';
import {IPersonSearchItem} from './searchTypes';

interface IPersonCardsProps {
	people: IPersonSearchItem[];
	hidden?: boolean;
}

function PersonCards({people, hidden}: IPersonCardsProps) {
	const results = useMemo(() => people.map(mapPersonToSearchResult), [people]);

	return (
		<SearchResultsList
			hidden={hidden}
			results={results}
			emptyText='Люди не найдены'
		/>
	);
}

export default PersonCards;
