import * as Popover from '@radix-ui/react-popover';
import {useRef, useState, type ReactNode} from 'react';
import {LuChevronDown, LuCircleHelp, LuFilm, LuGamepad2, LuTrophy, LuTv} from 'react-icons/lu';
import {Link} from 'react-router';

import type {ITmdbMediaCardItem} from 'shared/TmdbMediaCard/TmdbMediaCard';
import TabIndicator, {useTabContentMotion} from 'shared/CategoriesTab/TabIndicator';
import {useBem} from 'application/hooks';
import {getGameReleaseStatusBadge, getUserStatusBadge, type TMediaType} from 'shared/mediaStatus';
import pluralizeRu from 'shared/pluralizeRu';
import StatusBadge from 'shared/StatusBadge';
import Pagination from 'ui/Pagination/Pagination';
import RequestState from 'ui/RequestState/RequestState';
import {Rows, Skeleton} from 'ui/Skeleton/Skeleton';
import './media-ranking.scss';

const CATEGORIES = [
	{type: 'game', label: 'Игры', icon: LuGamepad2},
	{type: 'movie', label: 'Фильмы', icon: LuFilm},
	{type: 'show', label: 'Сериалы', icon: LuTv},
] as const;

function formatScore(value?: number, digits = 2) {
	return typeof value === 'number' ? value.toFixed(digits).replace('.', ',') : '—';
}

interface RankingItem extends ITmdbMediaCardItem {
	community?: {average?: number, platform?: number | null};
}

function RankingRow({item, type, rank}: {item: RankingItem; type: TMediaType; rank: number}) {
	const bem = useBem('media-ranking');
	const [expanded, setExpanded] = useState(false);
	const [failed, setFailed] = useState(false);
	const image = item.poster_path || item.backdrop_path;
	const count = item.vote_count || 0;
	const score = formatScore(item.vote_average, item.community ? 2 : 1);
	const badges = [getUserStatusBadge(type, item.user_status), type === 'game' && getGameReleaseStatusBadge(item.game_status)];
	const date = item.release_date_display || (item.release_date && new Date(item.release_date).toLocaleDateString('ru-RU'));
	const average = formatScore(item.community?.average, 1);
	const hasDetails = Boolean(item.genres || item.tags || item.platforms || item.overview);
	const platform = (item.community?.platform ?? -1) >= 0 ? item.community.platform : '—';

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
						<strong>{item.name || item.original_name || 'Без названия'}</strong>
						<span className={bem.element('meta')}>
							{date}
							{item.genres && <span className={bem.element('genres')}>{date && ' · '}{item.genres}</span>}
						</span>
						{badges.some(Boolean) && <span className={bem.element('badges')}>
							{badges.map(badge => badge && <StatusBadge key={badge.label} {...badge} size='sm' />)}
						</span>}
					</span>
				</Link>
				{item.community && <>
					<span className={bem.element('metric')}>{platform}</span>
					<span className={bem.element('metric')}>{average}</span>
				</>}
				<div className={bem.element('score')}>
					<strong aria-label={`Рейтинг ${score}`}>{score}</strong>
					<span>{count} {pluralizeRu(count, 'оценка', 'оценки', 'оценок')}</span>
				</div>
				{(hasDetails || item.community) && <button type='button' className={bem.element('toggle', {metricsOnly: !hasDetails})} aria-expanded={expanded}
					aria-label={`${expanded ? 'Скрыть подробности' : 'Подробнее'} · ${item.name}`}
					onClick={() => setExpanded(!expanded)}>
					<LuChevronDown aria-hidden />
				</button>}
			</div>
			<div className={bem.element('details', {expanded})} aria-hidden={!expanded}>
				<div>
					{item.community && <p className={bem.element('mobile-metrics')}>
						Средний балл {average} · {type === 'game' ? 'Metascore' : 'TMDB'} {platform}
					</p>}
					{item.genres && <p>Жанры: {item.genres}</p>}
					{item.platforms && <p>Платформы: {item.platforms}</p>}
					{item.tags && <p>Теги: {item.tags}</p>}
					{item.overview && <p>{item.overview}</p>}
				</div>
			</div>
		</li>
	);
}

interface MediaRankingProps {
	title: string;
	helpTitle: string;
	help: ReactNode;
	active: TMediaType;
	onChange: (type: TMediaType) => void;
	items: RankingItem[];
	isFetching: boolean;
	isError: boolean;
	refetch: () => void;
	pagination?: {page: number, pageSize: number, total: number, onChange: (page: number) => void};
}

export default function MediaRanking({
	title, helpTitle, help, active, onChange, items, isFetching, isError, refetch, pagination,
}: MediaRankingProps) {
	const bem = useBem('media-ranking');
	const header = useRef<HTMLElement>(null);
	const panel = useTabContentMotion(active);
	const community = Boolean(items[0]?.community);

	const renderRanking = () => {
		if (isFetching && !items.length) return <Skeleton label={`Загрузка · ${title}`}><Rows variant='ranking' /></Skeleton>;
		if (isError) return <RequestState status='error' message='Не удалось загрузить список' onRetry={refetch} />;
		if (!items.length) return <RequestState status='empty' message={pagination ? 'Пока недостаточно оценок для этого рейтинга' : 'Трендов пока нет'} />;

		const offset = pagination ? (pagination.page - 1) * pagination.pageSize : 0;
		return (
			<>
				<div className={bem.element('columns')}>
					<span>№</span>
					<span>Название</span>
					{community && <>
						<span>{active === 'game' ? 'Metascore' : 'TMDB'}</span>
						<span>Средний балл</span>
					</>}
					<span>{community ? 'Рейтинг' : active === 'game' ? 'Оценка IGDB' : 'Оценка TMDB'}</span>
				</div>
				<ol start={offset + 1}>
					{items.map((item, index) => (
						<RankingRow key={`${active}-${item.id}`} type={active} rank={offset + index + 1} item={item} />
					))}
				</ol>
				{pagination && <Pagination showSteps aroundCount={2} list={pagination}
					onChange={next => {
						pagination.onChange(next);
						header.current?.scrollIntoView({block: 'start'});
					}} />}
			</>
		);
	};

	return (
		<div className={bem.block({trending: !community})}>
			<header ref={header} className={bem.element('header')}>
				<h1>{title}</h1>
				<Popover.Root>
					<Popover.Trigger className={bem.element('help')}>
						<LuCircleHelp aria-hidden />{helpTitle}
					</Popover.Trigger>
					<Popover.Portal>
						<Popover.Content
							className={bem.element('popover')}
							aria-label={helpTitle}
							align='end'
							sideOffset={6}
							collisionPadding={12}
						>
							{help}
						</Popover.Content>
					</Popover.Portal>
				</Popover.Root>
			</header>
			<div className={bem.element('tabs')} role='group' aria-label='Категория рейтинга'>
				{CATEGORIES.map(({type, label, icon: Icon}) => (
					<button type='button' key={type} aria-pressed={active === type} onClick={() => onChange(type)}>
						<Icon aria-hidden />{label}
					</button>
				))}
				<TabIndicator active={active} />
			</div>
			<div ref={panel}>{renderRanking()}</div>
		</div>
	);
}
