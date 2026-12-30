import React, {useCallback, useMemo, useState} from 'react';
import EpisodeListPanel from 'shared/ShowDetails/EpisodeListPanel';
import {useWatch, type Control, type UseFormSetValue} from 'react-hook-form';
import {Link} from 'ui/Link';
import {useBem} from 'application/hooks';
import {LuChevronDown, LuClock} from 'react-icons/lu';
import RollingValue from '../../RollingValue';
import EpisodeRow from '../EpisodeRow';
import {ROUTE_SHOW} from 'routing/paths';
import {ISetEpisodesPayload, IUnwatchedEpisode, IUnwatchedShow} from '../types';
import pluralizeRu from '../../../../shared/pluralizeRu';
import formatDuration from '../../../../shared/formatDuration';
import './show-block.scss';

interface IRuntimeInfo {
	minutes: number;
	estimated: boolean;
}

const SHOW_STATES: Record<string, string> = {
	'Ended': 'Завершился',
	'Завершился': 'Завершился',
	'Returning Series': 'Продолжается',
	'Продолжается': 'Продолжается',
	'In Production': 'В производстве',
	'В производстве': 'В производстве',
	'Planned': 'Планируется',
	'Планируется': 'Планируется',
	'Pilot': 'Пилот',
	'Пилот': 'Пилот',
	'Canceled': 'Отменён',
	'Отменен': 'Отменён',
	'Отменён': 'Отменён',
};

function getSeasonStorageKey(showId: number, seasonNumber: number): string {
	return `unwatched:${showId}:${seasonNumber}`;
}

function getUserSeasonOpen(showId: number, seasonNumber: number): boolean {
	if (typeof window === 'undefined') {
		return true;
	}
	const localData = localStorage.getItem(getSeasonStorageKey(showId, seasonNumber));
	return localData ? localData === 'true' : true;
}

function setUserSeasonOpen(showId: number, seasonNumber: number, isOpen: boolean): void {
	if (typeof window === 'undefined') {
		return;
	}
	localStorage.setItem(getSeasonStorageKey(showId, seasonNumber), String(isOpen));
}

function getPosterSrc(path?: string): string | null {
	if (!path) {
		return null;
	}
	if (path.startsWith('http://') || path.startsWith('https://')) {
		return path;
	}
	return `https://image.tmdb.org/t/p/w185${path}`;
}

function getEpisodeRuntime(episode: IUnwatchedEpisode, fallbackRuntime: number): number {
	const minutes = Number(episode.tmdb_runtime);
	return minutes > 0 ? minutes : fallbackRuntime;
}

function getRuntimeInfo(episodes: IUnwatchedEpisode[], fallbackRuntime: number): IRuntimeInfo | null {
	const runtimes = episodes.map(episode => getEpisodeRuntime(episode, fallbackRuntime));
	if (runtimes.length === 0 || runtimes.some(minutes => minutes <= 0)) {
		return null;
	}

	return {
		estimated: episodes.some(episode => !(Number(episode.tmdb_runtime) > 0)),
		minutes: runtimes.reduce((sum, minutes) => sum + minutes, 0),
	};
}

function RemainingTime({runtime}: {runtime: IRuntimeInfo}) {
	return (
		<RollingValue value={runtime.minutes}>
			{`${runtime.estimated ? '≈ ' : ''}${formatDuration(runtime.minutes)}`}
		</RollingValue>
	);
}

function ProgressTrack({watched, total, selected}: {watched: number; total: number; selected: number}) {
	const bem = useBem('UnwatchedShow');
	return (
		<span className={bem.element('track')} aria-hidden='true'>
			<span style={{transform: `scaleX(${Math.min(1, (watched + selected) / total)})`}} />
			<span style={{transform: `scaleX(${watched / total})`}} />
		</span>
	);
}

interface IShowBlockProps {
	control: Control<Record<string, boolean>>;
	setValue: UseFormSetValue<Record<string, boolean>>;
	show: IUnwatchedShow;
	remaining: IUnwatchedShow;
	setShowEpisodeUserStatus: (showId: string, payload: ISetEpisodesPayload) => Promise<void>;
}

function ShowBlock({
	control,
	setValue,
	show,
	remaining,
	setShowEpisodeUserStatus,
}: IShowBlockProps) {
	const bem = useBem('UnwatchedShow');
	const episodeKeys = useMemo(() => show.seasons.flatMap(season =>
		season.episodes.map(episode => [show.tmdb_id, episode.tmdb_id].join('_'))
	), [show]);
	const selections = useWatch({
		control,
		name: episodeKeys,
		exact: true,
		compute: values => episodeKeys.filter((_, index) => values[index]),
	});
	const selectedKeys = useMemo(() => new Set(selections), [selections]);
	const [posterLoadError, setPosterLoadError] = useState(false);
	const [openSeasons, setOpenSeasons] = useState<Record<number, boolean>>(() =>
		Object.fromEntries(show.seasons.map(({tmdb_season_number: number}) =>
			[number, getUserSeasonOpen(show.tmdb_id, number)]
		))
	);
	const posterSrc = useMemo(() => getPosterSrc(show.tmdb_poster_path), [show.tmdb_poster_path]);
	const showState = SHOW_STATES[show.tmdb_status || ''];

	const totalEpisodes = useMemo(
		() => remaining.seasons?.reduce((sum, season) => sum + (season.episodes?.length || 0), 0) || 0,
		[remaining],
	);
	const runtime = useMemo(() => {
		const episodes = (remaining.seasons || []).flatMap(season => season.episodes || []);
		const knownRuntimes = episodes
			.map(episode => getEpisodeRuntime(episode, 0))
			.filter(episodeRuntime => episodeRuntime > 0);
		const defaultRuntime = Number(remaining.tmdb_episode_runtime);
		const fallbackRuntime = defaultRuntime > 0 ? defaultRuntime : (
			knownRuntimes.length > 0
				? Math.round(knownRuntimes.reduce((sum, episodeRuntime) => sum + episodeRuntime, 0) / knownRuntimes.length)
				: 0
		);

		return {
			fallbackRuntime,
			show: getRuntimeInfo(episodes, fallbackRuntime),
			seasons: new Map(
				(remaining.seasons || []).map(season => [
					season.tmdb_season_number,
					{count: season.episodes.length, time: getRuntimeInfo(season.episodes, fallbackRuntime)},
				])
			),
		};
	}, [remaining]);
	const totalAvailableEpisodes = Number(remaining.total_episodes_count || 0);
	const watchedEpisodes = Math.min(Number(remaining.watched_episodes_count || 0), totalAvailableEpisodes);
	const handleSeasonToggle = useCallback((seasonNumber: number, isOpen: boolean) => {
		setOpenSeasons(prev => ({
			...prev,
			[seasonNumber]: isOpen,
		}));
		setUserSeasonOpen(show.tmdb_id, seasonNumber, isOpen);
	}, [show.tmdb_id]);

	return (
		<article className={bem.block()} data-show-id={show.tmdb_id}>
			<header className={bem.element('head')}>
				<div className={bem.element('poster')}>
					{!posterLoadError && posterSrc ? (
						<img src={posterSrc} alt='' loading='lazy' onError={() => setPosterLoadError(true)} />
					) : (show.tmdb_name || '?').charAt(0).toUpperCase()}
				</div>
				<div className={bem.element('info')}>
					<h2 className={bem.element('name')}>
						<Link toRoute={ROUTE_SHOW} toRouteParams={{showId: show.tmdb_id}}>
							{show.tmdb_name}
						</Link>
					</h2>
					{showState && <span>{showState}</span>}
					<div className={bem.element('remaining')}>
						<span><RollingValue value={totalEpisodes} /> {pluralizeRu(totalEpisodes, 'серия', 'серии', 'серий')}</span>
						{runtime.show && (
							<span className={bem.element('runtime')}>
								<LuClock aria-hidden />
								<RemainingTime runtime={runtime.show} />
							</span>
						)}
					</div>
					{totalAvailableEpisodes > 0 && (
						<div className={bem.element('progress')}>
							Просмотрено <RollingValue value={watchedEpisodes} /> из {totalAvailableEpisodes}
							<ProgressTrack watched={watchedEpisodes} total={totalAvailableEpisodes} selected={selections.length} />
						</div>
					)}
				</div>
			</header>
			<div className={bem.element('seasons')}>
				{show.seasons.map(season => {
					const number = season.tmdb_season_number;
					const summary = runtime.seasons.get(number);
					const seasonRuntime = summary ? summary.time : getRuntimeInfo(season.episodes, runtime.fallbackRuntime);
					const count = summary?.count ?? season.episodes.length;
					const keys = season.episodes.map(episode => [show.tmdb_id, episode.tmdb_id].join('_'));
					const selected = keys.filter(key => selectedKeys.has(key)).length;
					const total = season.total_episodes_count || 0;
					const watched = Math.max(0, total - count);
					const open = openSeasons[number] ?? true;
					const panelId = `unwatched-${show.tmdb_id}-${number}`;
					const name = season.tmdb_name || `Сезон ${number}`;
					return (
						<section key={season.tmdb_id || number} data-season-number={number}>
							<div className={bem.element('summary')}>
								<label className={bem.element('select')}>
									<input
										type='checkbox'
										aria-label={`Выбрать все серии — ${show.tmdb_name}, ${name}`}
										checked={selected === keys.length}
										ref={input => { if (input) input.indeterminate = selected > 0 && selected < keys.length; }}
										onChange={event => keys.forEach(key => setValue(key, event.target.checked))}
									/>
								</label>
								<button type='button' aria-expanded={open} aria-controls={panelId} onClick={() => handleSeasonToggle(number, !open)}>
									<span className={bem.element('season-info')}>
										<strong>{name}</strong>
										<span><RollingValue value={count} /> {pluralizeRu(count, 'серия', 'серии', 'серий')}</span>
										{seasonRuntime && show.seasons.length > 1 && (
											<span><RemainingTime runtime={seasonRuntime} /></span>
										)}
									</span>
									{total > 0 && (
										<span className={bem.element('season-progress')} title={`Просмотрено ${watched} из ${total}`}>
											<RollingValue value={watched} /> / {total}
											<ProgressTrack watched={watched} total={total} selected={selected} />
										</span>
									)}
									<LuChevronDown aria-hidden />
								</button>
							</div>
							<EpisodeListPanel id={panelId} expanded={open}>
								<ul>
									{season.episodes.map(episode => (
										<li key={episode.tmdb_id} data-episode-id={episode.tmdb_id}>
											<EpisodeRow
												episode={episode}
												durationMinutes={getEpisodeRuntime(episode, runtime.fallbackRuntime)}
												showID={show.tmdb_id}
												seasonNumber={number}
												setShowEpisodeUserStatus={setShowEpisodeUserStatus}
												control={control}
											/>
										</li>
									))}
								</ul>
							</EpisodeListPanel>
						</section>
					);
				})}
			</div>
		</article>
	);
}

export default React.memo(ShowBlock);
