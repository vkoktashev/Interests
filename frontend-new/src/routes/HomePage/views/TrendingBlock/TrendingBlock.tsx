import {useTrendingQuery} from 'api/discoveryApi';
import React from "react";
import {useBem} from 'application/hooks';
import TmdbMediaCard from "../../../../shared/TmdbMediaCard/TmdbMediaCard";

function TrendingBlock() {
	const bem = useBem('home-page');

	const {currentData: movieItems = [], isLoading: moviesLoading, isError: moviesError} = useTrendingQuery('movie');
	const {currentData: showItems = [], isLoading: showsLoading, isError: showsError} = useTrendingQuery('show');

	return (
		<section className={bem.element('section', {compact: true})}>
			<div className={bem.element('trending-head')}>
				<h2 className={bem.element('section-title')}>Тренды TMDB</h2>
				<span className={bem.element('trending-note')}>Актуальное за день</span>
			</div>

			<div className={bem.element('trending-group')}>
				<div className={bem.element('trending-group-head')}>
					<h3 className={bem.element('trending-group-title')}>Фильмы</h3>
					{moviesLoading && movieItems.length === 0 && <span className={bem.element('trending-loading')}>Загрузка...</span>}
				</div>
				<div className={bem.element('trending-grid')}>
					{movieItems.slice(0, 6).map((item, index) => (
						<TmdbMediaCard
							key={`movie-${item.id || index}`}
							item={item}
							itemType='movie'
							className={bem.element('trending-card')}
						/>
					))}
					{!moviesLoading && movieItems.length === 0 && (
						<div className={bem.element('trending-empty')}>{moviesError ? 'Не удалось загрузить тренды фильмов' : 'Фильмов пока нет'}</div>
					)}
				</div>
			</div>

			<div className={bem.element('trending-group')}>
				<div className={bem.element('trending-group-head')}>
					<h3 className={bem.element('trending-group-title')}>Сериалы</h3>
					{showsLoading && showItems.length === 0 && <span className={bem.element('trending-loading')}>Загрузка...</span>}
				</div>
				<div className={bem.element('trending-grid')}>
					{showItems.slice(0, 6).map((item, index) => (
						<TmdbMediaCard
							key={`show-${item.id || index}`}
							item={item}
							itemType='show'
							className={bem.element('trending-card')}
						/>
					))}
					{!showsLoading && showItems.length === 0 && (
						<div className={bem.element('trending-empty')}>{showsError ? 'Не удалось загрузить тренды сериалов' : 'Сериалов пока нет'}</div>
					)}
				</div>
			</div>
		</section>
	);
}

export default TrendingBlock;
