import {Lines, Skeleton} from 'ui/Skeleton/Skeleton';
import {useMemo} from 'react';
import {LuArrowRight} from 'react-icons/lu';
import {Link} from 'react-router';

import {useUnwatchedQuery} from 'api/discoveryApi';
import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_SHOW, ROUTE_UNWATCHED} from 'routing/paths';

function getEpisodesCount(show) {
	return show?.seasons?.reduce((sum, season) => (
		sum + (season?.episodes?.length || 0)
	), 0) || 0;
}

function formatEpisodes(count: number) {
	if (count % 10 === 1 && count % 100 !== 11) return `${count} серия`;
	if (count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 10 || count % 100 >= 20)) {
		return `${count} серии`;
	}
	return `${count} серий`;
}

function UnwatchedCard() {
	const bem = useBem('home-page');

	const {currentData: unwatched, isLoading, isError} = useUnwatchedQuery();

	const items = useMemo(() => {
		if (!unwatched?.length) return [];
		return unwatched
			.map((show) => ({
				id: show.tmdb_id,
				name: show.tmdb_name,
				episodes: getEpisodesCount(show),
			}))
			.filter(item => item.episodes > 0)
			.sort((a, b) => b.episodes - a.episodes)
			.slice(0, 3);
	}, [unwatched]);

	return (
		<section className={bem.element('unwatched')} aria-label='Непросмотренные серии'>
			<h2 className={bem.element('unwatched-title')}>
				<Link to={getRouteHref(ROUTE_UNWATCHED)}>
					Непросмотренные серии <LuArrowRight aria-hidden='true' />
				</Link>
			</h2>
			{items.length > 0 ? (
				<ul className={bem.element('unwatched-list')}>
					{items.map(item => (
						<li key={item.id}>
							<Link to={getRouteHref(ROUTE_SHOW, {showId: item.id})}>{item.name}</Link>
							<span>{formatEpisodes(item.episodes)}</span>
						</li>
					))}
				</ul>
			) : isLoading ? (
				<Skeleton label='Загружаем серии…'><Lines count={3} /></Skeleton>
			) : (
				<p className={bem.element('unwatched-message')} role='status'>
					{isError ? 'Не удалось загрузить серии' : 'Все серии просмотрены'}
				</p>
			)}
		</section>
	);
}

export default UnwatchedCard;
