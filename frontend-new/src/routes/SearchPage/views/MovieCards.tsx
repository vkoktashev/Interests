import React, {useMemo} from 'react';
import SearchResultsList from './SearchResultsList';
import {mapMovieToSearchResult} from './searchMappers';
import {ITmdbMediaItem} from './searchTypes';

interface IMovieCardsProps {
	movies: ITmdbMediaItem[];
	hidden?: boolean;
}

function MovieCards({movies, hidden}: IMovieCardsProps) {
	const results = useMemo(() => movies.map(mapMovieToSearchResult), [movies]);

	return (
		<SearchResultsList
			hidden={hidden}
			results={results}
			emptyText='Фильмы не найдены'
		/>
	);
}

export default MovieCards;
