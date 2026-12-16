import {Lines, Skeleton} from 'ui/Skeleton/Skeleton';
import {useMemo} from 'react';
import {LuArrowRight, LuCalendarDays, LuFilm, LuGamepad2} from 'react-icons/lu';
import {MdLiveTv} from 'react-icons/md';
import {Link} from 'react-router';

import {useReleaseCalendarQuery} from 'api/discoveryApi';
import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_CALENDAR, ROUTE_GAME, ROUTE_MOVIE, ROUTE_SHOW_EPISODE} from 'routing/paths';
import {getGameReleaseStatusBadge} from 'shared/mediaStatus';

import {hasApproximateGameReleaseDate} from '../../../CalendarPage/calendarTypes';
import type {TCalendarMap} from '../../../CalendarPage/calendarTypes';

const RELEASE_LIMIT = 4;
const RELEASE_ICONS = {game: LuGamepad2, movie: LuFilm, episode: MdLiveTv};

interface IUpcomingRelease {
	href: string;
	title: string;
	kind: keyof typeof RELEASE_ICONS;
	detail: string;
	dateKey: string;
	dateLabel: string;
	isApproximate?: boolean;
	poster?: string;
}

function getUpcomingReleases(calendar: TCalendarMap): IUpcomingRelease[] {
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	const releases: IUpcomingRelease[] = [];
	const entries = Object.entries(calendar).sort(([first], [second]) => first.localeCompare(second));

	for (const [dateKey, day] of entries) {
		const date = new Date(`${dateKey}T00:00:00`);
		if (date < today) {
			continue;
		}

		const dateLabel = date.toLocaleDateString('ru-RU', {
			day: 'numeric',
			month: 'short',
			year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
		});
		releases.push(
			...(day.games ?? []).map((game): IUpcomingRelease => {
				const isApproximate = hasApproximateGameReleaseDate(game);
				const releaseStatus = getGameReleaseStatusBadge(game.game_status);
				return {
					href: getRouteHref(ROUTE_GAME, {gameId: game.slug}),
					title: game.name,
					kind: 'game',
					detail: releaseStatus ? `Игра · ${releaseStatus.label}` : 'Игра',
					dateKey,
					dateLabel: isApproximate ? game.release_date_display : dateLabel,
					isApproximate,
					poster: game.poster_path,
				};
			}),
			...(day.movies ?? []).map((movie): IUpcomingRelease => ({
				href: getRouteHref(ROUTE_MOVIE, {movieId: movie.tmdb_id}),
				title: movie.tmdb_name,
				kind: 'movie',
				detail: movie.calendar_release_type === 'digital' ? 'Цифровой релиз' : 'Фильм',
				dateKey,
				dateLabel,
				poster: movie.tmdb_poster_path,
			})),
			...(day.episodes ?? []).map((episode): IUpcomingRelease => ({
				href: getRouteHref(ROUTE_SHOW_EPISODE, {
					showId: episode.tmdb_show.tmdb_id,
					showSeasonId: episode.tmdb_season_number,
					showEpisodeId: episode.tmdb_episode_number,
				}),
				title: episode.tmdb_show.tmdb_name,
				kind: 'episode',
				detail: `Серия S${episode.tmdb_season_number}E${episode.tmdb_episode_number}`,
				dateKey,
				dateLabel,
				poster: episode.tmdb_show.tmdb_poster_path,
			})),
		);
		if (releases.length >= RELEASE_LIMIT) {
			return releases.slice(0, RELEASE_LIMIT);
		}
	}

	return releases;
}

export default function UpcomingReleasesCard({loggedIn}: {loggedIn: boolean}) {
	const bem = useBem('home-page');
	const {currentData: calendar, isFetching, isError} = useReleaseCalendarQuery(loggedIn ? 'personal' : 'public');
	const releases = useMemo(() => calendar ? getUpcomingReleases(calendar) : [], [calendar]);

	return (
		<section className={bem.element('releases')} aria-label='Ближайшие релизы'>
			<div className={bem.element('releases-header')}>
				<div>
					<h2 className={bem.element('releases-title')}>Ближайшие релизы</h2>
					<p className={bem.element('releases-source')}>{loggedIn ? 'Из ваших списков' : 'Все релизы сайта'}</p>
				</div>
				<Link className={bem.element('calendar-link')} to={getRouteHref(ROUTE_CALENDAR)}>
					<LuCalendarDays aria-hidden='true' />
					Календарь
				</Link>
			</div>
			{releases.length > 0 ? (
				<ul className={bem.element('release-list')}>
					{releases.map(({href, title, kind, detail, dateKey, dateLabel, isApproximate, poster}) => {
						const Icon = RELEASE_ICONS[kind];
						return (
							<li key={`${dateKey}:${href}`}>
								<Link to={href} className={bem.element('release-link')} title={title}>
									<span className={bem.element('release-cover')} aria-hidden='true'>
										<Icon />
										{poster && <img src={poster} alt='' onError={event => {event.currentTarget.hidden = true;}} />}
									</span>
									<span className={bem.element('release-info')}>
										<span className={bem.element('release-name')}>{title}</span>
										<span className={bem.element('release-detail')}>{detail}</span>
									</span>
									{isApproximate ? (
										<span className={bem.element('release-date')}>{dateLabel}</span>
									) : (
										<time className={bem.element('release-date')} dateTime={dateKey}>{dateLabel}</time>
									)}
									<LuArrowRight className={bem.element('release-arrow')} aria-hidden='true' />
								</Link>
							</li>
						);
					})}
				</ul>
			) : isFetching ? (
				<Skeleton label='Загружаем календарь…'><Lines count={3} /></Skeleton>
			) : (
				<p className={bem.element('releases-message')} role='status'>
					{isError ? 'Не удалось загрузить календарь' : 'Ближайших релизов пока нет'}
				</p>
			)}
		</section>
	);
}
