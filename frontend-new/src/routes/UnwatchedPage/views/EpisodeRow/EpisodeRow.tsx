import React, {useState} from 'react';
import {Link} from 'ui/Link';
import {useBem} from 'application/hooks';
import {useController, type Control} from 'react-hook-form';
import {LuStar, LuEye} from 'react-icons/lu';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from 'ui/DropdownMenu/DropdownMenu';
import Rating from '../../../../shared/Rating';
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
			<label
				className={bem.element('select')}
				onMouseDown={event => {
					if (event.shiftKey) event.preventDefault();
				}}
			>
				<input
					type='checkbox'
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
			<div className={bem.element('stars')}>
				<Rating withEye initialRating={-1} disabled={rating} onChange={onRateChange} />
			</div>
			<DropdownMenu>
				<DropdownMenuTrigger
					className={bem.element('rate')}
					aria-label={`Оценить ${code} — ${name}`}
					title='Отметить просмотр и поставить оценку'
					disabled={rating}
				>
					<LuStar aria-hidden />
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end' className={bem.element('scores')}>
					<DropdownMenuItem onSelect={() => onRateChange(0)}>
						<LuEye aria-hidden /> Просмотрено без оценки
					</DropdownMenuItem>
					{Array.from({length: 10}, (_, index) => (
						<DropdownMenuItem key={index} onSelect={() => onRateChange(index + 1)}>
							{index + 1}
						</DropdownMenuItem>
					))}
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}

export default React.memo(EpisodeRow);
