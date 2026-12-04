import {useCommunityPicksQuery} from 'api/discoveryApi';
import RequestState from 'ui/RequestState/RequestState';
import React, {useState} from 'react';
import LoadingOverlay from 'ui/LoadingOverlay/LoadingOverlay';
import Pagination from 'ui/Pagination/Pagination';
import {useBem} from 'application/hooks';
import CategoriesTab from '../../shared/CategoriesTab';
import StatusBadge from '../../shared/StatusBadge';
import TmdbMediaCard, {ITmdbMediaCardItem} from '../../shared/TmdbMediaCard/TmdbMediaCard';
import {getUserStatusBadge} from '../../shared/mediaStatus';
import pluralizeRu from '../UnwatchedPage/views/pluralizeRu';
import './community-picks-page.scss';

type TCategory = 'Игры' | 'Фильмы' | 'Сериалы';

const PAGE_SIZE = 50;
const CATEGORIES: TCategory[] = ['Игры', 'Фильмы', 'Сериалы'];

const CATEGORY_MEDIA = {Игры: 'game', Фильмы: 'movie', Сериалы: 'show'} as const;

function CommunityPicksPage() {
	const bem = useBem('community-picks-page');

	const [activeCategory, setActiveCategory] = useState<TCategory>('Игры');
	const [pageByCategory, setPageByCategory] = useState<Record<TCategory, number>>({
		Игры: 1,
		Фильмы: 1,
		Сериалы: 1,
	});
	const currentPage = pageByCategory[activeCategory];
	const itemType = CATEGORY_MEDIA[activeCategory];
	const {currentData, isFetching, isError, refetch} = useCommunityPicksQuery({
		type: itemType,
		page: currentPage,
		pageSize: PAGE_SIZE,
	});
	const results = currentData?.results || [];
	const showInitialLoader = isFetching && !results.length;

	return (
		<div className={bem.block()}>
			<div className={bem.element('header')}>
				<div>
					<h1 className={bem.element('title')}>Выбор пользователей Interests</h1>
					<p className={bem.element('subtitle')}>
						Полные рейтинги Interests по формуле IMDb. При равенстве учитывается Metascore / TMDB score.
					</p>
				</div>
			</div>

			<CategoriesTab
				className={bem.element('tabs')}
				categories={CATEGORIES}
				activeCategory={activeCategory}
				onChangeCategory={(category: string) => setActiveCategory(category as TCategory)}
			>
				<div className={bem.element('panel')}>
					<LoadingOverlay active={showInitialLoader} spinner text='Загружаем топ...'>
						<div className={bem.element('list')}>
							{results.map((item, index) => {
								const rank = (currentPage - 1) * PAGE_SIZE + index + 1;
								const mappedItem: ITmdbMediaCardItem = {
									id: item.id,
									name: item.name,
									poster_path: item.poster_path,
									backdrop_path: item.backdrop_path,
									release_date: item.release_date,
									release_date_display: item.release_date_display,
									overview: item.overview,
									genres: item.genres,
									platforms: item.platforms,
									tags: item.tags,
									user_status: item.user_status,
									game_status: item.game_status,
									vote_average: item.average_user_score,
									vote_count: item.ratings_count,
								};

								return (
									<div
										className={bem.element('row', {
											top1: rank === 1,
											top2: rank === 2,
											top3: rank === 3,
										})}
										key={`${activeCategory}-${item.id}-${rank}`}
									>
										<div className={bem.element('rank', {
											top1: rank === 1,
											top2: rank === 2,
											top3: rank === 3,
										})}>{rank}</div>
										<div className={bem.element('row-main')}>
											<TmdbMediaCard
												item={mappedItem}
												itemType={itemType}
												className={bem.element('card')}
											/>
											<div className={bem.element('points', {
												top1: rank === 1,
												top2: rank === 2,
												top3: rank === 3,
											})}>
												<div className={bem.element('points-main')}>
													{typeof item.weighted_score === 'number' ? item.weighted_score.toFixed(2) : '0.00'}
												</div>
												<div className={bem.element('points-meta')}>
													{item.ratings_count || 0} {pluralizeRu(item.ratings_count || 0, 'оценка', 'оценки', 'оценок')}
												</div>
												{typeof item.platform_score === 'number' && item.platform_score >= 0 && (
													<div className={bem.element('points-meta')}>
														{itemType === 'game' ? 'Metascore' : 'TMDB'}: {item.platform_score}
													</div>
												)}
												{(() => {
											const statusBadge = getUserStatusBadge(itemType, item.user_status);
											return statusBadge ? (
												<StatusBadge
													className={bem.element('points-status')}
													label={statusBadge.label}
													tone={statusBadge.tone}
													size='sm'
												/>
											) : null;
												})()}
											</div>
										</div>
									</div>
								);
							})}
							{!isFetching && isError && (
								<RequestState status='error' message='Не удалось загрузить рейтинг' onRetry={refetch} />
							)}
							{!isFetching && !isError && results.length === 0 && (
								<div className={bem.element('empty')}>Пока недостаточно оценок для этого рейтинга</div>
							)}
						</div>
					</LoadingOverlay>

					{currentData?.count > PAGE_SIZE && (
						<Pagination
							showSteps
							aroundCount={2}
							list={{
								total: currentData.count,
								page: currentPage,
								pageSize: PAGE_SIZE,
							}}
							onChange={page => {
								setPageByCategory(prev => ({...prev, [activeCategory]: page}));
							}}
						/>
					)}
				</div>
			</CategoriesTab>
		</div>
	);
}

export default CommunityPicksPage;
