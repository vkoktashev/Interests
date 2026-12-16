import React, { useEffect, useState } from "react";
import {useBem} from 'application/hooks';

import ShowReviewButton from '../ShowDetails/ShowReviewButton';
import Rating from '../Rating';
import "./detail-episode-row.scss";

function DetailEpisodeRow({
	episode,
	showID,
	setEpisodeUserStatus,
	reviewReady,
	loggedIn,
	userInfo,
	onSelectEpisodes,
	userWatchedShow,
	setSaveEpisodes,
	onCheckedChange,
	checkedValue,
	disabled = false,
}) {
	const bem = useBem('detail-episode-row');
	const [userRate, setUserRate] = useState(0);
	useEffect(() => {
		setUserRate(userInfo?.score);
	}, [userInfo]);

	function parseDate(date) {
		if (!date) {
			return 'TBA';
		}

		// Backend can return both "yyyy-mm-dd" and already formatted "dd.mm.yyyy".
		if (typeof date === 'string') {
			if (/^\d{2}\.\d{2}\.\d{4}$/.test(date)) {
				return date;
			}
			if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
				return date.split('-').reverse().join('.');
			}
		}

		const parsedDate = new Date(date);
		if (!Number.isNaN(parsedDate.getTime())) {
			return parsedDate.toLocaleDateString("ru-RU");
		}

		return 'TBA';
	}

	return (
		<div className={bem.block()}>
			<input
				type='checkbox'
				id={`cbEpisode${episode.id}`}
				checked={checkedValue}
				data-episode
				value={episode.id}
				title='Shift + клик — выбрать диапазон серий'
				aria-label={`Выбрать серию ${episode.episode_number} — ${episode.name}`}
				onMouseDown={event => {
					if (event.shiftKey) {event.preventDefault();}
				}}
				disabled={disabled || !userWatchedShow}
				onChange={(res) => {
					setSaveEpisodes(true);
					onSelectEpisodes(res);
				}}
				hidden={!loggedIn}
				className={bem.element('checkbox')}
			/>
			<p className={bem.element('date')}>{parseDate(episode.air_date)}</p>
			<a
				className={bem.element('name')}
				href={`/show/${showID}/season/${episode.season_number}/episode/${episode.episode_number}`}
				title={episode.name}>
				<span className={bem.element('episode-number')}>Серия {episode.episode_number}</span>
				<span className={bem.element('separator')}>•</span>
				<span className={bem.element('episode-title')}>{episode.name}</span>
			</a>
			<div hidden={!loggedIn} className={bem.element('rate')}>
				<Rating
					withEye={true}
					readonly={!loggedIn || disabled}
					disabled={!userWatchedShow}
					initialRating={userRate}
					onChange={async (score) => {
						try {
							await setEpisodeUserStatus(showID, {episodes: [{tmdb_id: episode.id, score}]});
							setUserRate(score);
							onCheckedChange([episode.id], score > -1);
						} catch {
							// Тост об ошибке показывает setEpisodeUserStatus; оценку и галочку не меняем
						}
					}}
				/>
				{loggedIn && (
					<ShowReviewButton
						episode
						name={`Серия ${episode.episode_number} · ${episode.name}`}
						review={userInfo?.review || ''}
						userWatchedShow={userWatchedShow}
						disabled={disabled || !reviewReady}
						onSave={review => setEpisodeUserStatus(showID, {
							episodes: [{
								tmdb_id: episode.id,
								review,
							}],
						})}
					/>
				)}
			</div>
		</div>
	);
}

export default DetailEpisodeRow;
