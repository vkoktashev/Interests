import React, {useMemo} from 'react';
import SearchResultsList from './SearchResultsList';
import {mapShowToSearchResult} from './searchMappers';
import {ITmdbMediaItem} from './searchTypes';

interface IShowCardsProps {
	shows: ITmdbMediaItem[];
	hidden?: boolean;
}

function ShowCards({shows, hidden}: IShowCardsProps) {
	const results = useMemo(() => shows.map(mapShowToSearchResult), [shows]);

	return (
		<SearchResultsList
			hidden={hidden}
			results={results}
			emptyText='Сериалы не найдены'
		/>
	);
}

export default ShowCards;
