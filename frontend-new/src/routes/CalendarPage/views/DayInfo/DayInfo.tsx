import {ReactNode, useState} from 'react';
import {LuFilm, LuGamepad2, LuTv} from 'react-icons/lu';
import {Link} from 'react-router';

import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_GAME, ROUTE_MOVIE, ROUTE_SHOW, ROUTE_SHOW_EPISODE} from 'routing/paths';

import StatusBadge from '../../../../shared/StatusBadge';
import {getGameReleaseStatusBadge} from '../../../../shared/mediaStatus';
import pluralizeRu from '../../../../shared/pluralizeRu';
import {hasApproximateGameReleaseDate, ICalendarDay, ICalendarGame} from '../../calendarTypes';
import './day-info.scss';

const categories = {
	games: {
		Icon: LuGamepad2,
		label: 'Игра',
	},
	movies: {
		Icon: LuFilm,
		label: 'Фильм',
	},
	episodes: {
		Icon: LuTv,
		label: 'Серия',
	},
};

interface ReleaseProps {
	type: keyof ICalendarDay,
	poster?: string,
	title: string,
	href: string,
	children?: ReactNode,
}

function Release({type, poster, title, href, children}: ReleaseProps) {
	const bem = useBem('day-info');
	const [failed, setFailed] = useState(false);
	const {Icon, label} = categories[type];

	return (
		<li className={bem.element('release', {[type]: true})}>
			<Link to={href}
				className={bem.element('cover')}
				aria-hidden='true'
				tabIndex={-1}>
				{poster && !failed
					? (
						<img src={poster}
							alt=''
							loading='lazy'
							onError={() => setFailed(true)} />
					)
					: (
						<Icon />
					)}
			</Link>
			<div>
				<Link to={href}
					className={bem.element('name')}>
					{title}
				</Link>
				{children && <div className={bem.element('details')}>{children}</div>}
			</div>
			<span className={bem.element('type')}>
				<Icon aria-hidden='true' />
				{label}
			</span>
		</li>
	);
}

function renderGame(game: ICalendarGame) {
	const status = getGameReleaseStatusBadge(game.game_status);
	const approximate = hasApproximateGameReleaseDate(game);
	return (
		<Release
			key={`game-${game.id}`}
			type='games'
			poster={game.poster_path}
			title={game.name}
			href={getRouteHref(ROUTE_GAME, {gameId: game.slug})}
		>
			{(approximate || status) && (
				<>
					{approximate && `Ориентировочно · ${game.release_date_display}`}
					{status && <StatusBadge label={status.label}
						tone={status.tone}
						size='sm' />}
				</>
			)}
		</Release>
	);
}
function DayInfo({dateKey, day}: {dateKey: string, day: ICalendarDay}) {
	const bem = useBem('day-info');
	const exactGames = day.games.filter(game => !hasApproximateGameReleaseDate(game));
	const approximateGames = day.games.filter(hasApproximateGameReleaseDate);
	const hasExact = Boolean(exactGames.length || day.movies.length || day.episodes.length);
	const date = new Date(`${dateKey}T00:00:00`);
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	const diff = Math.round((date.getTime() - today.getTime()) / 86400000);
	const relative =
		diff === 0
			? 'Сегодня'
			: diff === 1
				? 'Завтра'
				: `Через ${diff} ${pluralizeRu(diff, 'день', 'дня', 'дней')}`;

	return (
		<section className={bem.block()}>
			{(hasExact || !approximateGames.length) && (
				<header className={bem.element('header')}>
					<h2>
						<time dateTime={dateKey}>
							{date.toLocaleDateString('ru-RU', {
								day: 'numeric',
								month: 'long',
								year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
							})}
						</time>
					</h2>
					<span>{date.toLocaleDateString('ru-RU', {weekday: 'long'})}</span>
					<span className={bem.element('relative', {today: diff === 0})}>{relative}</span>
				</header>
			)}
			{!day.games.length && !day.movies.length && !day.episodes.length && (
				<p className={bem.element('empty')}>На этот день релизов нет</p>
			)}
			<ul>
				{exactGames.map(renderGame)}
				{day.movies.map(movie => (
					<Release
						key={`movie-${movie.tmdb_id}-${movie.calendar_release_type}`}
						type='movies'
						poster={movie.tmdb_poster_path}
						title={movie.tmdb_name}
						href={getRouteHref(ROUTE_MOVIE, {movieId: movie.tmdb_id})}
					>
						{movie.calendar_release_type === 'digital' ? 'Цифровой релиз' : 'В кино'}
					</Release>
				))}
				{day.episodes.map(episode => (
					<Release
						key={`episode-${episode.tmdb_id}`}
						type='episodes'
						poster={episode.tmdb_show.tmdb_poster_path}
						title={episode.tmdb_show.tmdb_name}
						href={getRouteHref(ROUTE_SHOW, {showId: episode.tmdb_show.tmdb_id})}
					>
						<Link
							to={getRouteHref(ROUTE_SHOW_EPISODE, {
								showId: episode.tmdb_show.tmdb_id,
								showSeasonId: episode.tmdb_season_number,
								showEpisodeId: episode.tmdb_episode_number,
							})}
						>
							S{episode.tmdb_season_number}E{episode.tmdb_episode_number}
							{episode.tmdb_name && ` · ${episode.tmdb_name}`}
						</Link>
					</Release>
				))}
			</ul>
			{approximateGames.length > 0 && (
				<>
					<header className={bem.element('header')}>
						<h2>Игры без точной даты</h2>
					</header>
					<ul>{approximateGames.map(renderGame)}</ul>
				</>
			)}
		</section>
	);
}

export default DayInfo;
