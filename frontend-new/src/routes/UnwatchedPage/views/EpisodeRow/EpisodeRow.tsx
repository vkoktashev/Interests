import React, {useRef, useState} from 'react';
import {Link} from 'ui/Link';
import {useBem} from 'application/hooks';
import {CheckboxField} from 'ui/form';
import {FaRegClock} from 'react-icons/fa';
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
	loggedIn: boolean;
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
	loggedIn,
}: IEpisodeRowProps) {
	const bem = useBem('episode-row');
	const [rate, setRate] = useState(-1);
	const savedRate = useRef(-1);
	const isEstimatedDuration = !(Number(episode.tmdb_runtime) > 0);

	const onRateChange = (score: number) => {
		setRate(score);
		setShowEpisodeUserStatus(String(showID), {
			episodes: [{
				tmdb_id: episode.tmdb_id,
				score,
			}],
		}).then(() => {
			savedRate.current = score;
		}).catch(() => {
			setRate(savedRate.current);
		});
	};

	return (
		<div className={bem.block()}>
			<div className={bem.element('left')}>
				<CheckboxField
					fieldLayoutClassName={bem.element('checkbox')}
					name={[showID, episode.tmdb_id].join('_')}
				/>
				<div className={bem.element('meta')}>
					<span className={bem.element('code')}>
						S{seasonNumber}E{episode.tmdb_episode_number}
					</span>
					<span className={bem.element('date')}>{formatDate(episode.tmdb_release_date)}</span>
				</div>
			</div>

			<div className={bem.element('center')}>
				<Link
					className={bem.element('name')}
					toRoute={ROUTE_SHOW_EPISODE}
					toRouteParams={{
						showId: showID,
						showSeasonId: seasonNumber,
						showEpisodeId: episode.tmdb_episode_number,
					}}
					title={episode.tmdb_name}
				>
					{episode.tmdb_name || `Серия ${episode.tmdb_episode_number}`}
				</Link>
				{durationMinutes > 0 && (
					<span
						className={bem.element('duration')}
						title={isEstimatedDuration ? 'Примерная длительность серии' : 'Длительность серии'}
					>
						<FaRegClock aria-hidden='true' />
						{isEstimatedDuration ? '≈ ' : ''}{formatDuration(durationMinutes)}
					</span>
				)}
			</div>

			{loggedIn && (
				<div className={bem.element('rate')}>
					<Rating
						withEye
						readonly={!loggedIn}
						initialRating={rate}
						onChange={onRateChange}
					/>
				</div>
			)}
		</div>
	);
}

export default EpisodeRow;
