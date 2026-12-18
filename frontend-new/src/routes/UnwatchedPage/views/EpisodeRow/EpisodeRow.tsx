import React, {useState} from 'react';
import {Link} from 'ui/Link';
import {useBem} from 'application/hooks';
import {useController, type Control} from 'react-hook-form';
import ResponsiveRating from '../../../../shared/Rating/ResponsiveRating';
import formatDuration from '../../../../shared/formatDuration';
import {ROUTE_SHOW_EPISODE} from 'routing/paths';
import {ISetEpisodesPayload, IUnwatchedEpisode} from '../types';
import './episode-row.scss';

interface IEpisodeRowProps {
	episode: IUnwatchedEpisode;
	durationMinutes: number;
	showID: number;
	seasonNumber: number;
	setShowEpisodeUserStatus: (showId: string, payload: ISetEpisodesPayload) => Promise<void>;
	control: Control<Record<string, boolean>>;
}

function formatDate(date?: string): string {
	if (!date) {
		return 'Дата неизвестна';
	}
	const parsedDate = new Date(date);
	if (Number.isNaN(parsedDate.getTime())) {
		return 'Дата неизвестна';
	}
	return parsedDate.toLocaleDateString('ru-RU');
}

function EpisodeRow({
	episode,
	durationMinutes,
	showID,
	seasonNumber,
	setShowEpisodeUserStatus,
	control,
}: IEpisodeRowProps) {
	const bem = useBem('UnwatchedEpisode');
	const {field} = useController<Record<string, boolean>>({
		name: [showID, episode.tmdb_id].join('_'),
		control,
		defaultValue: false,
	});
	const [rating, setRating] = useState(false);
	const name = episode.tmdb_name || `Серия ${episode.tmdb_episode_number}`;
	const code = `S${seasonNumber}E${episode.tmdb_episode_number}`;
	const onRateChange = async (score: number) => {
		setRating(true);
		try {
			await setShowEpisodeUserStatus(String(showID), {
				episodes: [{tmdb_id: episode.tmdb_id, score}],
			});
		} catch {
			// The page reports save errors and keeps the episode in the list.
		} finally {
			setRating(false);
		}
	};

	return (
		<div className={bem.block({selected: field.value})}>
			<label className={bem.element('select')}>
				<input
					type='checkbox'
					onMouseDown={event => {
						if (event.shiftKey) event.preventDefault();
					}}
					data-episode
					title='Shift + клик — выбрать диапазон серий'
					aria-label={`Выбрать ${code} — ${name}`}
					name={field.name}
					ref={field.ref}
					onChange={field.onChange}
					onBlur={field.onBlur}
					checked={Boolean(field.value)}
					disabled={rating}
				/>
			</label>
			<span className={bem.element('code')}>{code}</span>
			<Link
				className={bem.element('name')}
				toRoute={ROUTE_SHOW_EPISODE}
				toRouteParams={{
					showId: showID,
					showSeasonId: seasonNumber,
					showEpisodeId: episode.tmdb_episode_number,
				}}
				title={name}
			>
				{name}
			</Link>
			<span className={bem.element('date')}>{formatDate(episode.tmdb_release_date)}</span>
			<span className={bem.element('duration')}>
				{durationMinutes > 0 && (
					<>{!(Number(episode.tmdb_runtime) > 0) && '≈ '}{formatDuration(durationMinutes)}</>
				)}
			</span>
			<ResponsiveRating withEye
				className={bem.element('stars')}
				label={`Оценить ${code} — ${name}`}
				disabled={rating}
				onChange={onRateChange}
			/>
		</div>
	);
}

export default React.memo(EpisodeRow);
