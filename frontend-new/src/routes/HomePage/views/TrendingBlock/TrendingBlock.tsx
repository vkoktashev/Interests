import {useTrendingQuery} from 'api/discoveryApi';
import {useBem} from 'application/hooks';

import TmdbMediaCard from '../../../../shared/TmdbMediaCard/TmdbMediaCard';

function TrendingBlock() {
	const bem = useBem('home-page');
	const movies = useTrendingQuery('movie');
	const shows = useTrendingQuery('show');
	const groups = [
		{type: 'movie', title: 'Фильмы', empty: 'Фильмов пока нет', error: 'Не удалось загрузить тренды фильмов', query: movies},
		{type: 'show', title: 'Сериалы', empty: 'Сериалов пока нет', error: 'Не удалось загрузить тренды сериалов', query: shows},
	] as const;

	return (
		<section className={bem.element('section', {media: true})}>
			<header className={bem.element('section-head')}>
				<h2 className={bem.element('section-title')}>Тренды TMDB</h2>
				<span className={bem.element('section-note')}>Актуальное за день</span>
			</header>

			<div className={bem.element('media-columns')}>
				{groups.map(({type, title, empty, error, query}) => {
					const items = query.currentData ?? [];
					return (
						<div key={type} className={bem.element('trending-group')}>
							<div className={bem.element('trending-group-head')}>
								<h3 className={bem.element('trending-group-title')}>{title}</h3>
								{query.isLoading && items.length === 0 && (
									<span className={bem.element('trending-loading')}>Загрузка...</span>
								)}
							</div>
							<div className={bem.element('trending-list')}>
								{items.slice(0, 6).map((item, index) => (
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
