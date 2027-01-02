import SegmentedControl from 'shared/SegmentedControl/SegmentedControl';
import {useEffect, useRef, useState} from 'react';
import {LuCalendarDays, LuChevronDown, LuBuilding2} from 'react-icons/lu';
import {useParams, useSearchParams} from 'react-router';

import {type StudioRole, useStudioQuery} from 'api/studioApi';
import {useBem, useSelector} from 'application/hooks';
import RatingStar from 'shared/Rating/RatingStar';
import {getUser} from 'reducers/auth';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_GAME} from 'routing/paths';
import MediaTile from 'shared/MediaTile/MediaTile';
import Pagination from 'ui/Pagination/Pagination';
import RequestState from 'ui/RequestState/RequestState';
import {Block, Lines, Skeleton} from 'ui/Skeleton/Skeleton';

import './studio-page.scss';

const filters = [
	{
		key: 'all',
		label: 'Все'
	},
	{
		key: 'developed',
		label: 'Разработанные'
	},
	{
		key: 'published',
		label: 'Изданные'
	},
] as const;

function Studio({id, authorized}: {id: string, authorized: boolean}) {
	const bem = useBem('studio-page');
	const [params, setParams] = useSearchParams();
	const [expanded, setExpanded] = useState(false);
	const [logoFailed, setLogoFailed] = useState(false);
	const catalog = useRef<HTMLElement>(null);
	const role = filters.find(item => item.key === params.get('role'))?.key ?? 'all';
	const gamesOnly = params.get('games_only') !== '0';
	const mine = authorized && params.get('mine') === '1';
	const page = /^[1-9]\d{0,5}$/.test(params.get('page')) ? Number(params.get('page')) : 1;
	const {data: studio, currentData, isError, refetch} = useStudioQuery({
		id,
		role,
		mine,
		gamesOnly,
		page
	});

	useEffect(() => {
		if (studio?.name) {
			document.title = studio.name + ' - Interests';
		}
	}, [studio?.name]);

	function navigate({nextRole = role, onlyMine = mine, onlyGames = gamesOnly, nextPage = 1}: {
		nextRole?: StudioRole,
		onlyMine?: boolean,
		onlyGames?: boolean,
		nextPage?: number,
	}) {
		const next = new URLSearchParams();
		if (nextRole !== 'all') {next.set('role', nextRole);}
		if (!onlyGames) {next.set('games_only', '0');}
		if (onlyMine) {next.set('mine', '1');}
		if (nextPage > 1) {next.set('page', String(nextPage));}
		setParams(next, {preventScrollReset: true});
		if (page !== nextPage) {catalog.current?.scrollIntoView({block: 'start'});}
	}

	const loading = (
		<Skeleton label='Загрузка игр'
			className={bem.element('grid')}>
			{Array.from({length: 10}, (_, i) => <Block key={i}
				ratio='3 / 4' />)}
		</Skeleton>
	);
	if (!studio) {
		if (isError) {
			return <RequestState status='error'
				message='Не удалось загрузить студию'
				onRetry={refetch} />;
		}
		return (
			<article className={bem.block()}>
				<Skeleton label='Загрузка студии'
					className={bem.element('header')}>
					<Block ratio='1' />
					<Lines count={5} />
				</Skeleton>
				{loading}
			</article>
		);
	}

	const long = studio.description.length > 360;
	const initials = studio.name.split(/\s+/)
		.slice(0, 2)
		.map(word => word[0])
		.join('');
	return (
		<article className={bem.block()}>
			<header className={bem.element('header')}>
				<div className={bem.element('logo')}
					aria-hidden='true'>
					{studio.logo && !logoFailed
						? <img src={studio.logo}
							alt=''
							onError={() => setLogoFailed(true)} />
						: initials}
				</div>
				<div className={bem.element('identity')}>
					<h1>{studio.name}</h1>
					{(studio.founded || studio.parent) && (
						<div className={bem.element('facts')}>
							{studio.founded && <span><LuCalendarDays aria-hidden />Год основания — {studio.founded}</span>}
							{studio.parent && <span><LuBuilding2 aria-hidden />Входит в {studio.parent}</span>}
						</div>
					)}
				</div>
				{studio.description && (
					<div className={bem.element('about')}>
						<p>{long && !expanded
							? studio.description.slice(0, 360)
								.replace(/\s+\S*$/, '') + '…'
							: studio.description}</p>
						{long && (
							<button type='button'
								aria-expanded={expanded}
								onClick={() => setExpanded(!expanded)}>
								{expanded ? 'Свернуть' : 'Читать полностью'} <LuChevronDown aria-hidden />
							</button>
						)}
					</div>
				)}
			</header>

			<section ref={catalog}
				className={bem.element('catalog')}
				aria-label='Игры студии'>
				<div className={bem.element('toolbar')}>
					<SegmentedControl
						className={bem.element('filters')}
						label='Роль студии'
						value={role}
						options={filters.map(({key, label}) => ({
							value: key, label: <>{label} <span>{studio.counts[key]}</span></>,
						}))}
						onChange={nextRole => navigate({nextRole})}
					/>
					<div className={bem.element('options')}>
						<label title='Основные игры, ремейки и ремастеры без специальных изданий'>
							<input type='checkbox'
								checked={gamesOnly}
								onChange={() => navigate({onlyGames: !gamesOnly})} />
							Только игры
						</label>
						{authorized && (
							<label>
								<input type='checkbox'
									checked={mine}
									onChange={() => navigate({onlyMine: !mine})} />
								Только моё
							</label>
						)}
					</div>
				</div>
				{!currentData ? (
					isError
						? <RequestState status='error'
							message='Не удалось загрузить игры'
							onRetry={refetch} />
						: loading
				) : currentData.games.length ? (
					<ul className={bem.element('grid')}>
						{currentData.games.map(game => {
							const credit = game.developed && game.published
								? 'Разработка и издание'
								: game.developed ? 'Разработка' : 'Издание';
							return (
								<MediaTile key={game.id}
									to={getRouteHref(ROUTE_GAME, {gameId: game.slug})}
									title={game.name}
									poster={game.poster}
									score={game.rating ? <><RatingStar />{(game.rating / 10).toFixed(1)}</> : undefined}
									status={game.user_status}
									detail={game.user_score ? 'Моя оценка ' + game.user_score : undefined}
									comment={[game.year, credit].filter(Boolean)
										.join(' · ')} />
							);
						})}
					</ul>
				) : (
					<RequestState status='empty'
						message={mine ? 'В вашем списке нет таких игр' : 'В этом разделе пока нет игр'} />
				)}
				{currentData && (
					<Pagination showSteps
						aroundCount={2}
						className={bem.element('pages')}
						list={{
							page,
							total: currentData.counts[role],
							pageSize: currentData.page_size
						}}
						onChange={next => navigate({nextPage: next})} />
				)}
			</section>
		</article>
	);
}

export default function StudioPage() {
	const {studioId} = useParams();
	const user = useSelector(getUser);
	return <Studio key={studioId + ':' + user?.id}
		id={studioId}
		authorized={Boolean(user?.id)} />;
}
