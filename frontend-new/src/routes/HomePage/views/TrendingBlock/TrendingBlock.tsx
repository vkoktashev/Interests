import {LuArrowRight} from 'react-icons/lu';
import {Link} from 'react-router';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_TRENDING} from 'routing/paths';
import {Rows, Skeleton} from 'ui/Skeleton/Skeleton';
import {useTrendingQuery} from 'api/discoveryApi';
import {useBem} from 'application/hooks';

import TmdbMediaCard from '../../../../shared/TmdbMediaCard/TmdbMediaCard';

function TrendingBlock() {
	const bem = useBem('home-page');
	const games = useTrendingQuery('game');
	const movies = useTrendingQuery('movie');
	const shows = useTrendingQuery('show');
	const groups = [
		{
			type: 'game', title: 'Игры', source: 'По посещениям IGDB',
			empty: 'Игр пока нет', error: 'Не удалось загрузить тренды игр', query: games,
		},
		{
			type: 'movie', title: 'Фильмы', source: 'TMDB за день',
			empty: 'Фильмов пока нет', error: 'Не удалось загрузить тренды фильмов', query: movies,
		},
		{
			type: 'show', title: 'Сериалы', source: 'TMDB за день',
			empty: 'Сериалов пока нет', error: 'Не удалось загрузить тренды сериалов', query: shows,
		},
	] as const;

	return (
		<section className={bem.element('section', {media: true})}>
			<header className={bem.element('section-head')}>
				<h2 className={bem.element('section-title')}>Тренды</h2>
				<Link className={bem.element('section-link')} to={getRouteHref(ROUTE_TRENDING)}>
					Все тренды <LuArrowRight aria-hidden='true' />
				</Link>
			</header>

			<div className={bem.element('media-columns')}>
				{groups.map(({type, title, source, empty, error, query}) => {
					const items = query.currentData ?? [];
					return (
						<div key={type} className={bem.element('trending-group')}>
							<div className={bem.element('trending-group-head')}>
								<h3 className={bem.element('trending-group-title')}>{title}</h3>
								<span className={bem.element('section-note')}>{source}</span>
							</div>
							<div className={bem.element('trending-list')}>
								{query.isLoading && !items.length && (
									<Skeleton label={`Загрузка · ${title}`}>
										<Rows variant='trending' count={3} />
									</Skeleton>
								)}
								{items.slice(0, 3).map((item, index) => (
									<TmdbMediaCard
										key={item.id || index}
										item={item}
										itemType={type}
										className={bem.element('trending-card')}
									/>
								))}
								{!query.isLoading && items.length === 0 && (
									<div className={bem.element('trending-empty')}>{query.isError ? error : empty}</div>
								)}
							</div>
						</div>
					);
				})}
			</div>
		</section>
	);
}

export default TrendingBlock;
