import {useCallback, useEffect, useMemo} from 'react';
import {skipToken} from '@reduxjs/toolkit/query';
import {FormProvider, useForm} from 'react-hook-form';
import {LuArrowRight, LuSearch} from 'react-icons/lu';
import SearchSkeleton from './views/SearchSkeleton';
import {Button} from 'ui/form';
import Pagination from 'ui/Pagination/Pagination';
import {getApiErrorStatus} from 'application/api';
import {useBem, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import RequestState from 'ui/RequestState/RequestState';
import {Link, useNavigate, useSearchParams} from 'react-router';
import useWindowDimensions from '../../hooks/useWindowDimensions';
import CategoriesTab from '../../shared/CategoriesTab';
import GameCards from './views/GameCards';
import MovieCards from './views/MovieCards';
import PersonCards from './views/PersonCards';
import SearchResultsList from './views/SearchResultsList';
import {mapStudioToSearchResult} from './views/searchMappers';
import ShowCards from './views/ShowCards';
import UserCards from './views/UserCards';
import GameFilters from './GameFilters';
import MediaFilters from './MediaFilters';
import {
	DEFAULT_SEARCH_PLATFORMS,
	MEDIA_PAGE_SIZE,
	SEARCH_PAGE_SIZE,
	TMDB_MAX_PAGES,
	useSearchCatalogQuery,
	useSearchPlatformsQuery,
} from './searchApi';
import type {TSearchRequest, TSearchResult} from './searchApi';
import {
	EMPTY_MEDIA_FILTERS,
	getMediaFilterEntries,
	IMediaSearchFilters,
	isMediaSearchCategory,
	readMediaFilters,
} from './views/mediaSearchFilters';
import {
	CATALOG_SEARCH_CATEGORIES,
	DEFAULT_GAME_TYPE_IDS,
	DEFAULT_PLATFORM_IDS,
	GAME_TYPE_OPTIONS,
	SEARCH_CATEGORIES,
	SEARCH_CATEGORY_SLUGS,
	TCatalogSearchCategory,
	TGameTypeId,
	TSearchCategory,
} from './views/searchTypes';
import './search-page.scss';

const GAME_TYPES_STORAGE_KEY = 'search.gameTypes';
const PLATFORMS_STORAGE_KEY = 'search.platforms';
const PREVIEW_SIZE = 8;

interface ISearchFormValues {
	query: string;
	page: number;
	activeCategory: TSearchCategory;
	gameTypes: number[];
	platformIds: number[];
	mediaFilters: IMediaSearchFilters;
}

const CATEGORY_LOADING_TEXT: Record<TSearchCategory, string> = {
	Все: 'Ищем по всем категориям...',
	Игры: 'Ищем игры...',
	Фильмы: 'Ищем фильмы...',
	Сериалы: 'Ищем сериалы...',
	Люди: 'Ищем людей...',
	Студии: 'Ищем студии...',
	Пользователи: 'Ищем пользователей...',
};

function getSearchErrorText(error: unknown): string {
	if (getApiErrorStatus(error) === 503) {
		return 'Поиск временно недоступен: внешний сервис не отвечает. Попробуйте чуть позже.';
	}
	return 'Не удалось выполнить поиск. Попробуйте ещё раз.';
}

function normalizeQuery(value: unknown): string {
	if (!value) {
		return '';
	}
	return String(value).trim();
}

function getCategory(value: unknown): TSearchCategory {
	if (SEARCH_CATEGORIES.includes(value as TSearchCategory)) {
		return value as TSearchCategory;
	}
	return SEARCH_CATEGORIES[0];
}

function getCategoryBySlug(value: unknown): TSearchCategory {
	const normalizedValue = normalizeQuery(value).toLowerCase();
	return SEARCH_CATEGORIES.find(category => SEARCH_CATEGORY_SLUGS[category] === normalizedValue) || getCategory(value);
}

function getPage(value: unknown): number {
	const page = Math.floor(Number(value));
	if (!isFinite(page) || page < 1) {
		return 1;
	}
	return page;
}

function normalizeGameTypes(values: number[]): number[] {
	const selectedTypeIds = new Set(values);
	return GAME_TYPE_OPTIONS
		.map(gameType => gameType.id)
		.filter(gameTypeId => selectedTypeIds.has(gameTypeId));
}

function parseGameTypes(value: string): number[] | null {
	const normalizedValue = normalizeQuery(value);
	if (normalizedValue === 'none') {
		return [];
	}

	const gameTypeIds = normalizedValue.split(',').map(gameTypeId => Number(gameTypeId));
	const availableGameTypeIds = new Set<number>(GAME_TYPE_OPTIONS.map(gameType => gameType.id));
	if (
		gameTypeIds.length === 0
		|| gameTypeIds.some(gameTypeId => !Number.isInteger(gameTypeId) || !availableGameTypeIds.has(gameTypeId))
	) {
		return null;
	}

	return normalizeGameTypes(gameTypeIds);
}

function areDefaultGameTypes(gameTypes: number[]): boolean {
	return gameTypes.length === DEFAULT_GAME_TYPE_IDS.length
		&& gameTypes.every((gameTypeId, index) => gameTypeId === DEFAULT_GAME_TYPE_IDS[index]);
}

function getSavedGameTypes(): number[] | null {
	if (typeof window === 'undefined') {
		return null;
	}

	let savedValue: string | null;
	try {
		savedValue = window.localStorage.getItem(GAME_TYPES_STORAGE_KEY);
	} catch {
		return null;
	}
	if (savedValue === null) {
		return null;
	}

	const gameTypes = parseGameTypes(savedValue);
	if (gameTypes === null) {
		try {
			window.localStorage.removeItem(GAME_TYPES_STORAGE_KEY);
		} catch {
			return null;
		}
	}
	return gameTypes;
}

function saveGameTypes(gameTypes: number[]) {
	if (typeof window === 'undefined') {
		return;
	}

	const normalizedGameTypes = normalizeGameTypes(gameTypes);
	try {
		if (areDefaultGameTypes(normalizedGameTypes)) {
			window.localStorage.removeItem(GAME_TYPES_STORAGE_KEY);
		} else {
			window.localStorage.setItem(
				GAME_TYPES_STORAGE_KEY,
				normalizedGameTypes.length > 0 ? normalizedGameTypes.join(',') : 'none'
			);
		}
	} catch {
		return;
	}
}

function getGameTypes(value: unknown): number[] {
	if (value === undefined || value === null || value === '') {
		return getSavedGameTypes() ?? [...DEFAULT_GAME_TYPE_IDS];
	}

	return parseGameTypes(String(value)) ?? [...DEFAULT_GAME_TYPE_IDS];
}

function normalizePlatformIds(values: number[]): number[] {
	return Array.from(new Set(values.map(Number).filter(value => Number.isInteger(value) && value > 0)))
		.sort((firstId, secondId) => firstId - secondId);
}

function parsePlatformIds(value: string): number[] | null {
	const normalizedValue = normalizeQuery(value);
	if (normalizedValue === 'none') {
		return [];
	}

	const platformIds = normalizedValue.split(',').map(platformId => Number(platformId));
	if (
		platformIds.length === 0
		|| platformIds.some(platformId => !Number.isInteger(platformId) || platformId <= 0)
	) {
		return null;
	}

	return normalizePlatformIds(platformIds);
}

function areDefaultPlatformIds(platformIds: number[]): boolean {
	return platformIds.length === DEFAULT_PLATFORM_IDS.length
		&& platformIds.every((platformId, index) => platformId === DEFAULT_PLATFORM_IDS[index]);
}

function getSavedPlatformIds(): number[] | null {
	if (typeof window === 'undefined') {
		return null;
	}

	let savedValue: string | null;
	try {
		savedValue = window.localStorage.getItem(PLATFORMS_STORAGE_KEY);
	} catch {
		return null;
	}
	if (savedValue === null) {
		return null;
	}

	const platformIds = parsePlatformIds(savedValue);
	if (platformIds === null) {
		try {
			window.localStorage.removeItem(PLATFORMS_STORAGE_KEY);
		} catch {
			return null;
		}
	}
	return platformIds;
}

function savePlatformIds(platformIds: number[]) {
	if (typeof window === 'undefined') {
		return;
	}

	const normalizedPlatformIds = normalizePlatformIds(platformIds);
	try {
		if (areDefaultPlatformIds(normalizedPlatformIds)) {
			window.localStorage.removeItem(PLATFORMS_STORAGE_KEY);
		} else {
			window.localStorage.setItem(
				PLATFORMS_STORAGE_KEY,
				normalizedPlatformIds.length > 0 ? normalizedPlatformIds.join(',') : 'none'
			);
		}
	} catch {
		return;
	}
}

function getPlatformIds(value: unknown): number[] {
	if (value === undefined || value === null || value === '') {
		return getSavedPlatformIds() ?? [...DEFAULT_PLATFORM_IDS];
	}

	return parsePlatformIds(String(value)) ?? [...DEFAULT_PLATFORM_IDS];
}

function buildSearchUrl(values: ISearchFormValues): string {
	const params = new URLSearchParams();
	const query = normalizeQuery(values.query);
	const activeCategory = getCategory(values.activeCategory);
	const page = getPage(values.page);
	const gameTypes = normalizeGameTypes(values.gameTypes);
	const platformIds = normalizePlatformIds(values.platformIds);

	if (query) {
		params.set('query', query);
	}
	if (activeCategory !== 'Все') {
		params.set('category', SEARCH_CATEGORY_SLUGS[activeCategory]);
	}
	if (activeCategory !== 'Все' && (query || isMediaSearchCategory(activeCategory)) && page > 1) {
		params.set('page', String(isMediaSearchCategory(activeCategory) ? Math.min(page, TMDB_MAX_PAGES) : page));
	}
	if (isMediaSearchCategory(activeCategory)) {
		for (const [field, value] of getMediaFilterEntries(values.mediaFilters, Boolean(query))) {
			params.set(field, value);
		}
	}
	if (!areDefaultGameTypes(gameTypes)) {
		params.set('game_types', gameTypes.length > 0 ? gameTypes.join(',') : 'none');
	}
	if (!areDefaultPlatformIds(platformIds)) {
		params.set('platforms', platformIds.length > 0 ? platformIds.join(',') : 'none');
	}

	const queryString = params.toString();
	return queryString ? `/search?${queryString}` : '/search';
}

function toSearchRequest(
	category: TCatalogSearchCategory,
	{query, page, gameTypes, platformIds, mediaFilters}: ISearchFormValues,
): TSearchRequest {
	if (category === 'Игры') {
		return {category, query, page, gameTypes, platformIds};
	}
	if (isMediaSearchCategory(category)) {
		return {category, query, page, filters: Object.fromEntries(getMediaFilterEntries(mediaFilters, Boolean(query)))};
	}
	return {category, query, page};
}

function renderCategoryCards(result: TSearchResult, limit?: number) {
	switch (result.category) {
		case 'Игры':
			return <GameCards games={result.items.slice(0, limit)} />;
		case 'Фильмы':
			return <MovieCards movies={result.items.slice(0, limit)} />;
		case 'Сериалы':
			return <ShowCards shows={result.items.slice(0, limit)} />;
		case 'Люди':
			return <PersonCards people={result.items.slice(0, limit)} />;
		case 'Студии':
			return <SearchResultsList results={result.items.slice(0, limit).map(mapStudioToSearchResult)}
				emptyText='Студии не найдены' />;
		case 'Пользователи':
			return <UserCards users={result.items.slice(0, limit)} />;
	}
}

function SearchPreview({values, category, isAuthenticated}: {
	values: ISearchFormValues;
	category: TCatalogSearchCategory;
	isAuthenticated: boolean;
}) {
	const bem = useBem('search-page');
	const categoryValues = {...values, activeCategory: category, page: 1, mediaFilters: EMPTY_MEDIA_FILTERS};
	const {currentData: result, error, isFetching, refetch} = useSearchCatalogQuery(
		toSearchRequest(category, categoryValues),
		{refetchOnMountOrArgChange: isAuthenticated},
	);

	if (result?.items.length === 0 && !error) {
		return null;
	}

	return (
		<section className={bem.element('preview')} aria-label={category}>
			<h2 className={bem.element('preview-title')}>
				<Link
					className={bem.element('preview-link')}
					to={buildSearchUrl(categoryValues)}
					aria-label={`${category} — полный поиск`}
				>
					{category} <LuArrowRight aria-hidden='true' />
				</Link>
			</h2>
			{error && !isFetching ? (
				<RequestState status='error' message={getSearchErrorText(error)} onRetry={() => void refetch()} />
			) : result ? (
				renderCategoryCards(result, PREVIEW_SIZE)
			) : (
				<SearchSkeleton label={CATEGORY_LOADING_TEXT[category]} users={category === 'Пользователи'} preview />
			)}
		</section>
	);
}

function SearchPage() {
	const bem = useBem('search-page');
	const {width} = useWindowDimensions();
	const navigate = useNavigate();
	const isAuthenticated = useSelector(state => Boolean(getUser(state)));

	const [searchParams] = useSearchParams();
	const queryFromRoute = normalizeQuery(searchParams.get('query'));
	const activeCategory = getCategoryBySlug(searchParams.get('category'));
	const isMediaCategory = isMediaSearchCategory(activeCategory);
	const page = getPage(searchParams.get('page'));
	const currentPage = isMediaCategory ? Math.min(page, TMDB_MAX_PAGES) : page;
	const gameTypesParam = searchParams.get('game_types');
	const platformsParam = searchParams.get('platforms');
	const selectedGameTypes = useMemo(() => getGameTypes(gameTypesParam), [gameTypesParam]);
	const selectedPlatformIds = useMemo(() => getPlatformIds(platformsParam), [platformsParam]);
	const year = searchParams.get('year');
	const genre = searchParams.get('genre');
	const originalLanguage = searchParams.get('original_language');
	const minRating = searchParams.get('min_rating');
	const sort = searchParams.get('sort');
	const mediaFilters = useMemo(() => readMediaFilters({
		year,
		genre,
		original_language: originalLanguage,
		min_rating: minRating,
		sort,
	}), [year, genre, originalLanguage, minRating, sort]);
	const form = useForm<Pick<ISearchFormValues, 'query' | 'platformIds'>>({
		defaultValues: {query: queryFromRoute, platformIds: selectedPlatformIds},
	});
	const {reset} = form;
	const hasSearch = isMediaCategory || Boolean(queryFromRoute);
	const searchValues = useMemo(() => ({
		query: queryFromRoute,
		page: currentPage,
		activeCategory,
		gameTypes: selectedGameTypes,
		platformIds: selectedPlatformIds,
		mediaFilters,
	}), [activeCategory, currentPage, queryFromRoute, selectedGameTypes, selectedPlatformIds, mediaFilters]);

	const {currentData: result, error, isFetching, refetch} = useSearchCatalogQuery(
		hasSearch && activeCategory !== 'Все' ? toSearchRequest(activeCategory, searchValues) : skipToken,
		{refetchOnMountOrArgChange: isAuthenticated},
	);
	const {currentData: platforms = DEFAULT_SEARCH_PLATFORMS} = useSearchPlatformsQuery(
		activeCategory === 'Игры' ? undefined : skipToken,
	);

	const navigateToSearch = useCallback((values: ISearchFormValues, isReplace = false) => {
		navigate(buildSearchUrl(values), {replace: isReplace});
	}, [navigate]);

	const submitQuery = useCallback((query: string) => {
		navigateToSearch({...searchValues, query, page: 1});
	}, [navigateToSearch, searchValues]);

	const submitSearch = useCallback((values: Pick<ISearchFormValues, 'query' | 'platformIds'>) => {
		submitQuery(values.query);
	}, [submitQuery]);

	const changeGameType = useCallback((gameTypeId: TGameTypeId, isSelected: boolean) => {
		const nextGameTypes = isSelected
			? normalizeGameTypes([...selectedGameTypes, gameTypeId])
			: selectedGameTypes.filter(selectedGameTypeId => selectedGameTypeId !== gameTypeId);

		saveGameTypes(nextGameTypes);
		navigateToSearch({
			...searchValues,
			page: 1,
			gameTypes: nextGameTypes,
		}, true);
	}, [navigateToSearch, searchValues, selectedGameTypes]);

	const changePlatforms = useCallback((platformIds: number[]) => {
		const nextPlatformIds = normalizePlatformIds(platformIds);
		if (
			nextPlatformIds.length === selectedPlatformIds.length
			&& nextPlatformIds.every((platformId, index) => platformId === selectedPlatformIds[index])
		) {
			return;
		}

		savePlatformIds(nextPlatformIds);
		navigateToSearch({
			...searchValues,
			page: 1,
			platformIds: nextPlatformIds,
		}, true);
	}, [navigateToSearch, searchValues, selectedPlatformIds]);

	useEffect(() => {
		reset({query: queryFromRoute, platformIds: selectedPlatformIds});
	}, [activeCategory, queryFromRoute, reset, selectedPlatformIds]);

	const renderContent = () => {
		if (!hasSearch) {
			return (
				<div className={bem.element('empty-state')}>
					Введите запрос, чтобы начать поиск
				</div>
			);
		}

		if (activeCategory === 'Все') {
			return (
				<>
					<div className={bem.element('overview')}>
						{CATALOG_SEARCH_CATEGORIES.map(category => (
							<SearchPreview key={category} values={searchValues} category={category} isAuthenticated={isAuthenticated} />
						))}
					</div>
					<p className={bem(bem.element('empty-state'), bem.element('overview-empty'))} role='status'>
						Ничего не найдено
					</p>
				</>
			);
		}

		if (error && !isFetching) {
			return (
				<RequestState status='error' message={getSearchErrorText(error)} onRetry={() => void refetch()} />
			);
		}

		return result
			? renderCategoryCards(result)
			: <SearchSkeleton label={CATEGORY_LOADING_TEXT[activeCategory]} users={activeCategory === 'Пользователи'} />;
	};

	const total = result?.total || 0;
	const pageSize = isMediaCategory ? MEDIA_PAGE_SIZE : SEARCH_PAGE_SIZE;
	const showPagination = !error && total > pageSize;

	return (
		<div className={bem.block()}>
			<div className={bem.element('body')}>
				<header className={bem.element('header')}>
					<h1 className={bem.element('title')}>Поиск</h1>
					<form
						className={bem.element('query')}
						role='search'
						aria-label='Поиск по каталогу'
						onSubmit={form.handleSubmit(submitSearch)}
					>
						<div className={bem.element('query-field')}>
							<LuSearch aria-hidden='true' />
							<input
								{...form.register('query')}
								className={bem.element('query-input')}
								type='search'
								aria-label='Поисковый запрос'
								placeholder='Название или имя'
								enterKeyHint='search'
							/>
						</div>
						<Button type='submit' className={bem.element('submit')}>Найти</Button>
					</form>
				</header>

				<CategoriesTab
					animated
					className={bem.element('tabs')}
					categories={[...SEARCH_CATEGORIES]}
					activeCategory={activeCategory}
					onChangeCategory={(category: string) => {
						const normalizedCategory = getCategory(category);
						if (normalizedCategory === activeCategory) {
							return;
						}
						navigateToSearch({
							...searchValues,
							query: form.getValues('query'),
							activeCategory: normalizedCategory,
							page: 1,
							mediaFilters: EMPTY_MEDIA_FILTERS,
						}, true);
					}}
				>
					<div className={bem.element('results')}>
						{activeCategory === 'Игры' && (
							<FormProvider {...form}>
								<GameFilters
									platforms={platforms}
									selectedPlatformIds={selectedPlatformIds}
									selectedTypeIds={selectedGameTypes}
									onPlatformChange={changePlatforms}
									onTypeChange={changeGameType}
								/>
							</FormProvider>
						)}
						{isMediaCategory && (
							<MediaFilters
								key={activeCategory}
								category={activeCategory}
								hasTitleQuery={Boolean(queryFromRoute)}
								filters={mediaFilters}
								onChange={filters => navigateToSearch({
									...searchValues,
									page: 1,
									mediaFilters: readMediaFilters(filters),
								})}
								onBrowse={() => submitQuery('')}
							/>
						)}
						<div aria-busy={isFetching}>{renderContent()}</div>

						{showPagination && (
							<Pagination
								showSteps
								aroundCount={width <= 540 ? 1 : 3}
								list={{
									total,
									page: currentPage,
									pageSize,
								}}
								onChange={nextPage => {
									navigateToSearch({
										...searchValues,
										page: nextPage,
									}, true);
								}}
							/>
						)}
					</div>
				</CategoriesTab>
			</div>
		</div>
	);
}

export default SearchPage;
