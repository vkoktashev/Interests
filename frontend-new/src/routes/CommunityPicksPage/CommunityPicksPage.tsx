import {useRef, useState} from 'react';
import {LuChevronDown, LuCircleHelp, LuFilm, LuGamepad2, LuTrophy, LuTv} from 'react-icons/lu';
import {Link} from 'react-router';

import {type ICommunityPick, useCommunityPicksQuery} from 'api/discoveryApi';
import TabIndicator, {useTabContentMotion} from 'shared/CategoriesTab/TabIndicator';
import {useBem} from 'application/hooks';
import {getGameReleaseStatusBadge, getUserStatusBadge, type TMediaType} from 'shared/mediaStatus';
import pluralizeRu from 'shared/pluralizeRu';
import StatusBadge from 'shared/StatusBadge';
import Pagination from 'ui/Pagination/Pagination';
import RequestState from 'ui/RequestState/RequestState';
import {Rows, Skeleton} from 'ui/Skeleton/Skeleton';
import './community-picks-page.scss';

const PAGE_SIZE = 50;
const CATEGORIES = [
	{type: 'game', label: 'Игры', icon: LuGamepad2},
	{type: 'movie', label: 'Фильмы', icon: LuFilm},
	{type: 'show', label: 'Сериалы', icon: LuTv},
] as const;

function formatScore(value?: number, digits = 2) {
	return typeof value === 'number' ? value.toFixed(digits).replace('.', ',') : '—';
}

function RankingRow({item, type, rank}: {item: ICommunityPick; type: TMediaType; rank: number}) {
	const bem = useBem('community-picks-page');
	const [expanded, setExpanded] = useState(false);
	const [failed, setFailed] = useState(false);
	const image = item.poster_path || item.backdrop_path;
	const count = item.ratings_count || 0;
	const badges = [getUserStatusBadge(type, item.user_status), type === 'game' && getGameReleaseStatusBadge(item.game_status)];
	const date = item.release_date_display || (item.release_date && new Date(item.release_date).toLocaleDateString('ru-RU'));
	const average = formatScore(item.average_user_score, 1);
	const hasDetails = Boolean(item.genres || item.tags || item.platforms || item.overview);
	const platform = item.platform_score != null && item.platform_score >= 0 ? item.platform_score : '—';

	return (
		<li className={bem.element('entry')}>
			<div className={bem.element('row')}>
				<span className={bem.element('rank', {place: rank <= 3 ? rank : undefined})}>
					{rank <= 3 && <LuTrophy aria-hidden />}{rank}
				</span>
				<Link className={bem.element('title')} to={`/${type}/${item.id}`}>
					<span className={bem.element('poster', {game: type === 'game'})} aria-hidden>
						{image && !failed
							? <img src={image} alt='' loading='lazy' onError={() => setFailed(true)} />
							: item.name?.charAt(0)}
					</span>
					<span className={bem.element('body')}>
						<strong>{item.name || 'Без названия'}</strong>
						<span className={bem.element('meta')}>
							{date}
							{item.genres && <span className={bem.element('genres')}>{date && ' · '}{item.genres}</span>}
						</span>
						{badges.some(Boolean) && <span className={bem.element('badges')}>
							{badges.map(badge => badge && <StatusBadge key={badge.label} {...badge} size='sm' />)}
						</span>}
					</span>
				</Link>
				<span className={bem.element('metric')}>{platform}</span>
				<span className={bem.element('metric')}>{average}</span>
				<div className={bem.element('score')}>
					<strong aria-label={`Рейтинг ${formatScore(item.weighted_score)}`}>{formatScore(item.weighted_score)}</strong>
					<span>{count} {pluralizeRu(count, 'оценка', 'оценки', 'оценок')}</span>
				</div>
				<button type='button' className={bem.element('toggle', {metricsOnly: !hasDetails})} aria-expanded={expanded}
					aria-label={`${expanded ? 'Скрыть подробности' : 'Подробнее'} · ${item.name}`}
					onClick={() => setExpanded(!expanded)}>
					<LuChevronDown aria-hidden />
				</button>
			</div>
			<div className={bem.element('details', {expanded})} aria-hidden={!expanded}>
				<div>
					<p className={bem.element('mobile-metrics')}>
						Средний балл {average} · {type === 'game' ? 'Metascore' : 'TMDB'} {platform}
					</p>
					{item.genres && <p>Жанры: {item.genres}</p>}
					{item.platforms && <p>Платформы: {item.platforms}</p>}
					{item.tags && <p>Теги: {item.tags}</p>}
					{item.overview && <p>{item.overview}</p>}
				</div>
			</div>
		</li>
	);
}

export default function CommunityPicksPage() {
	const bem = useBem('community-picks-page');
	const header = useRef<HTMLElement>(null);
	const [active, setActive] = useState<TMediaType>('game');
	const panel = useTabContentMotion(active);
	const [pages, setPages] = useState({game: 1, movie: 1, show: 1});
	const page = pages[active];
	const {currentData, isFetching, isError, refetch} = useCommunityPicksQuery({
		type: active, page, pageSize: PAGE_SIZE,
	});
	const results = currentData?.results || [];

	const renderRanking = () => {
		if (isFetching && !results.length) return <Skeleton label='Загрузка рейтинга'><Rows variant='ranking' /></Skeleton>;
		if (isError) return <RequestState status='error' message='Не удалось загрузить рейтинг' onRetry={refetch} />;
		if (!results.length) return <RequestState status='empty' message='Пока недостаточно оценок для этого рейтинга' />;

		const offset = (page - 1) * PAGE_SIZE;
		return (
			<>
				<div className={bem.element('columns')}>
					<span>№</span>
					<span>Название</span>
					<span>{active === 'game' ? 'Metascore' : 'TMDB'}</span>
					<span>Средний балл</span>
					<span>Рейтинг</span>
				</div>
				<ol start={offset + 1}>
					{results.map((item, index) => (
						<RankingRow key={`${active}-${item.id}`} type={active} rank={offset + index + 1} item={item} />
					))}
				</ol>
				<Pagination showSteps aroundCount={2} list={{total: currentData.count, page, pageSize: PAGE_SIZE}}
					onChange={next => {
						setPages(prev => ({...prev, [active]: next}));
						header.current?.scrollIntoView({block: 'start'});
					}} />
			</>
		);
	};

	return (
		<div className={bem.block()}>
			<header ref={header} className={bem.element('header')}>
				<h1>Выбор пользователей Interests</h1>
				<details className={bem.element('help')}>
					<summary><LuCircleHelp aria-hidden />Как считается рейтинг</summary>
					<p>По формуле IMDb к оценкам тайтла добавляются две оценки со средним баллом по категории.
						Чем больше оценок, тем ближе рейтинг к среднему баллу тайтла.
						При равенстве выше стоит {active === 'game' ? 'игра с большим Metascore' : 'тайтл с большей оценкой TMDB'}.</p>
				</details>
			</header>
			<div className={bem.element('tabs')} role='group' aria-label='Категория рейтинга'>
				{CATEGORIES.map(({type, label, icon: Icon}) => (
					<button type='button' key={type} aria-pressed={active === type} onClick={() => setActive(type)}>
						<Icon aria-hidden />{label}
					</button>
				))}
				<TabIndicator active={active} />
			</div>
			<div ref={panel}>{renderRanking()}</div>
		</div>
	);
}
