import React, {useMemo} from 'react';
import SearchResultsList from './SearchResultsList';
import {mapGameToSearchResult} from './searchMappers';
import {IGameSearchItem} from './searchTypes';

interface IGameCardsProps {
	games: IGameSearchItem[];
	hidden?: boolean;
}

function GameCards({games, hidden}: IGameCardsProps) {
	const results = useMemo(() => games.map(mapGameToSearchResult), [games]);

	return (
		<SearchResultsList
			hidden={hidden}
			results={results}
			emptyText='Игры не найдены'
		/>
	);
}

export default GameCards;
