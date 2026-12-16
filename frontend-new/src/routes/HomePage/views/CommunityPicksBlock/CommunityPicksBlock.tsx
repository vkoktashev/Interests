import {Rows, Skeleton} from 'ui/Skeleton/Skeleton';
import {useCommunityPicksQuery} from 'api/discoveryApi';
import type {ICommunityPick} from 'api/discoveryApi';
import React from "react";
import {LuArrowRight} from 'react-icons/lu';
import {Link} from 'react-router';
import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_COMMUNITY_PICKS} from 'routing/paths';
import TmdbMediaCard, {ITmdbMediaCardItem} from "../../../../shared/TmdbMediaCard/TmdbMediaCard";
import {getUserStatusBadge} from '../../../../shared/mediaStatus';

function CommunityPicksBlock() {
	const bem = useBem('home-page');

	const games = useCommunityPicksQuery({type: 'game', limit: 6});
	const movies = useCommunityPicksQuery({type: 'movie', limit: 6});
	const shows = useCommunityPicksQuery({type: 'show', limit: 6});

	const renderCard = (item: ICommunityPick, type: 'game' | 'movie' | 'show') => {
		const mappedItem: ITmdbMediaCardItem = {
			id: Number.isNaN(Number(item.id)) ? (item.id as any) : Number(item.id),
			name: item.name,
			poster_path: item.poster_path,
			backdrop_path: item.backdrop_path,
			release_date: item.release_date,
			release_date_display: item.release_date_display,
			vote_average: item.average_user_score,
			vote_count: item.ratings_count,
			overview: item.overview,
			genres: item.genres,
			platforms: item.platforms,
			tags: item.tags,
			user_status: item.user_status,
			game_status: item.game_status,
		};

		return (
			<TmdbMediaCard
				key={`${type}-${item.id}`}
				item={mappedItem}
				itemType={type}
				statusBadge={getUserStatusBadge(type, item.user_status)}
				className={bem.element('trending-card')}
			/>
		);
	};

	const renderGroup = (title: string, type: 'game' | 'movie' | 'show', query: typeof games) => {
		const items = query.currentData?.results || [];
		return (
			<div className={bem.element('trending-group')}>
				<div className={bem.element('trending-group-head')}>
					<h3 className={bem.element('trending-group-title')}>{title}</h3>
				</div>
				<div className={bem.element('trending-list')}>
					{query.isLoading && !items.length && (
						<Skeleton label={`Загрузка · ${title}`}>
							<Rows variant='trending' count={6} />
						</Skeleton>
					)}
					{items.map(item => renderCard(item, type))}
					{!query.isLoading && !items.length && (
						<div className={bem.element('trending-empty')}>{query.isError ? 'Не удалось загрузить рейтинг' : 'Пока недостаточно оценок'}</div>
					)}
				</div>
			</div>
		);
	};

	return (
		<section className={bem.element('section', {media: true})}>
			<header className={bem.element('section-head')}>
				<h2 className={bem.element('section-title')}>Выбор пользователей Interests</h2>
				<Link className={bem.element('section-link')} to={getRouteHref(ROUTE_COMMUNITY_PICKS)}>
					Полные топы <LuArrowRight aria-hidden='true' />
				</Link>
			</header>
			<div className={bem.element('media-columns')}>
				{renderGroup('Игры', 'game', games)}
				{renderGroup('Фильмы', 'movie', movies)}
				{renderGroup('Сериалы', 'show', shows)}
			</div>
		</section>
	);
}

export default CommunityPicksBlock;
