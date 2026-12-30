import {skipToken} from '@reduxjs/toolkit/query';
import EpisodeListPanel from 'shared/ShowDetails/EpisodeListPanel';
import {useMediaDetailQuery, useMediaUserInfoQuery, useUpdateMediaTrackingMutation} from 'api/mediaApi';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Block, Skeleton} from 'ui/Skeleton/Skeleton';
import useSerialUpdates from 'hooks/useSerialUpdates';

import DetailEpisodeRow from '../../../../shared/DetailEpisodeRow';
import pluralizeRu from '../../../../shared/pluralizeRu';
import ResponsiveRating from '../../../../shared/Rating/ResponsiveRating';
import formatDuration from '../../../../shared/formatDuration';

import ShowReviewButton from '../../../../shared/ShowDetails/ShowReviewButton';
import './season-block.scss';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {openModal} from 'reducers/dialogs';
import loginForm from '../../../../modals/LoginForm';
import {setSaveEpisodes} from 'reducers/ui';
import {saveFailedNotification, savedNotification} from '../../../../shared/saveNotifications';

function SeasonBlock({
	showID,
	seasonNumber,
	fallbackRuntime,
	userWatchedShow,
	className,
	onSeasonLoad,
	onSeasonUserInfoLoad,
	episodeCheckedOverrides,
	onSelectEpisodes,
	onSelectSeason,
	onCheckedChange,
	onPendingChange,
	savedEpisodes,
	onEpisodesSaved,
	onBusyChange,
	disabled,
}) {
	const bem = useBem('season-block');
	const mounted = useRef(true);
	useEffect(() => {
		mounted.current = true;
		return () => { mounted.current = false; };
	}, []);
	const dispatch = useDispatch();
	const [updateMediaTracking] = useUpdateMediaTrackingMutation();
	const user = useSelector(getUser);

	const [userRate, setUserRate] = useState(0);
	const [review, setReview] = useState('');
	const [expanded, setExpanded] = useState(false);

	const mediaTarget = showID && seasonNumber != null ? {type: 'show', id: showID, season: seasonNumber} as const : skipToken;
	const {
		currentData: showSeason,
		isLoading: showSeasonIsLoading,
		error: showSeasonError,
	} = useMediaDetailQuery(mediaTarget);

	const {currentData: showUserInfo, isLoading: userInfoIsLoading} = useMediaUserInfoQuery(user ? mediaTarget : skipToken);

	const totalEpisodesCount = showSeason?.episodes?.length || 0;
	const episodeInfo = useMemo(() => {
		const info = new Map<string, any>((showUserInfo?.episodes_user_info || []).map(item => [String(item.tmdb_id), item]));
		savedEpisodes.forEach(item => info.set(String(item.tmdb_id), {...info.get(String(item.tmdb_id)), ...item}));
		return info;
	}, [showUserInfo, savedEpisodes]);
	const watchedEpisodesCount = (showSeason?.episodes || []).filter(episode => (
		episodeCheckedOverrides[String(episode.id)] ?? (episodeInfo.get(String(episode.id))?.score > -1)
	)).length;
	const pendingEpisodes = useMemo(() => (showSeason?.episodes || []).flatMap(episode => {
		const persisted = episodeInfo.get(String(episode.id))?.score > -1;
		const checked = episodeCheckedOverrides[String(episode.id)] ?? persisted;
		return persisted === checked ? [] : [{tmdb_id: episode.id, score: checked ? 0 : -1}];
	}), [showSeason, episodeInfo, episodeCheckedOverrides]);

	const confirmedRate = useRef(0);
	const {sendUpdate, pickFromSnapshot} = useSerialUpdates({type: 'show', id: showID, season: seasonNumber} as const, {
		onSettled: ({data}) => {
			if (data) {
				confirmedRate.current = data.score || 0;
				setReview(data.review || '');
			}
			setUserRate(confirmedRate.current);
		},
	});

	const setSeasonStatus = useCallback((payload) => {
		sendUpdate(payload, {notify: true}).catch(() => {});
	}, [sendUpdate]);

	const setEpisodesStatus = useCallback(async (showId: string, payload: any) => {
		onBusyChange(true);
		try {
			await updateMediaTracking({target: {type: 'show', id: showId}, action: 'episodes', update: payload}).unwrap();
			dispatch(savedNotification());
			if (mounted.current) onEpisodesSaved(payload.episodes);
		} catch (error) {
			dispatch(saveFailedNotification());
			throw error;
		} finally {
			if (mounted.current) onBusyChange(false);
		}
	}, [updateMediaTracking, dispatch, onEpisodesSaved, onBusyChange]);

	useEffect(() => {
		confirmedRate.current = showUserInfo?.user_info?.score || 0;
		const values = pickFromSnapshot({
			score: confirmedRate.current,
			review: showUserInfo?.user_info?.review || '',
		});
		if ('review' in values) {setReview(values.review);}
		if ('score' in values) setUserRate(values.score);
	}, [showUserInfo, pickFromSnapshot]);

	const setSaveEpisodesLocal = useCallback((value: boolean) => {
		dispatch(setSaveEpisodes(value));
	}, [dispatch]);

	useEffect(() => {
		if (showSeason) {
			onSeasonLoad(showSeason);
		}
	}, [showSeason]);

	useEffect(() => {
		if (showUserInfo) {
			onSeasonUserInfoLoad(seasonNumber, showUserInfo);
		}
	}, [showUserInfo]);

	useEffect(() => {
		onPendingChange(seasonNumber, pendingEpisodes);
	}, [seasonNumber, pendingEpisodes, onPendingChange]);

	if (showSeasonError || (!showSeasonIsLoading && !showSeason) || (showSeason && !showSeason.episodes?.length)) {
		return null;
	}

	if (!showSeason) {
		return (
			<Skeleton className={bem(bem.element('header'), className)}
				label='Загрузка сезона'>
				<Block width='30%' height={18} />
				<Block width='20%' height={18} />
			</Skeleton>
		);
	}

	const estimated = showSeason.episodes.some(episode => !(episode.runtime > 0));
	const seasonMinutes = estimated && !fallbackRuntime ? 0 : showSeason.episodes.reduce(
		(sum, episode) => sum + (episode.runtime > 0 ? Number(episode.runtime) : fallbackRuntime), 0,
	);

	return (
		<div key={showSeason?.id} className={bem(bem.block(), className)}>
			<div className={bem.element('header')}>
				<div className={bem.element('title-col')}>
					<a
						href={`/show/${showID}/season/${seasonNumber}`}
						className={bem.element('link')}>
						<h3 className={bem.element('name')}>{showSeason?.name}</h3>
					</a>
					<div className={bem.element('meta')}>
						{user && totalEpisodesCount > 0
							? (
								<>
									<progress
										aria-label={`Просмотрено серий · ${showSeason?.name}`}
										value={watchedEpisodesCount}
										max={totalEpisodesCount}
									/>
									<span>{watchedEpisodesCount} из {totalEpisodesCount}</span>
								</>
							)
							: <span>{totalEpisodesCount} {pluralizeRu(totalEpisodesCount, 'серия', 'серии', 'серий')}</span>}
						{seasonMinutes > 0 && (
							<span title='Продолжительность сезона'>{estimated && '≈ '}{formatDuration(seasonMinutes)}</span>
						)}
					</div>
				</div>

				<div hidden={!user}
					className={bem.element('rate')}>
					<ResponsiveRating
						label={`Оценить сезон · ${showSeason.name}`}
						score={userRate}
						readonly={disabled}
						disabled={!userWatchedShow}
						onChange={(score) => {
							if (!user) {
								dispatch(openModal(loginForm));
							} else {
								setUserRate(score);
								setSeasonStatus({ score: score });
							}
						}}
					/>
					<ShowReviewButton
						name={showSeason?.name}
						review={review}
						userWatchedShow={userWatchedShow}
						disabled={disabled || !showUserInfo}
						onSave={async text => {
							await sendUpdate({review: text});
							dispatch(savedNotification());
						}}
					/>
				</div>
				<button
					type='button'
					className={bem.element('summary')}
					aria-expanded={expanded}
					aria-controls={`episodes-${showID}-${seasonNumber}`}
					aria-label={`${expanded ? 'Свернуть' : 'Показать'} серии · ${showSeason?.name}`}
					onClick={() => setExpanded(current => !current)}
				>
					<span>{expanded ? 'Свернуть' : 'Серии'}</span>
				</button>
			</div>
			<EpisodeListPanel id={`episodes-${showID}-${seasonNumber}`} expanded={expanded}>
				<label hidden={!user}
					className={bem.element('check-all')}>
					Выбрать все&nbsp;
					<input
						className={bem.element('check-all-input')}
						type='checkbox'
						disabled={disabled || userInfoIsLoading || !userWatchedShow}
						checked={totalEpisodesCount > 0 && watchedEpisodesCount === totalEpisodesCount}
						onChange={(res) => {
							setSaveEpisodesLocal(true);
							onSelectSeason(showSeason.episodes.map(episode => episode.id), res.target.checked);
						}}
					/>
				</label>
				<ul className={bem.element('episodes-ul')}>
					{showSeason?.episodes
						?.map(episode => (
							<li className={bem.element('episode')}
								key={episode.id}>
								<DetailEpisodeRow
									episode={episode}
									fallbackRuntime={fallbackRuntime}
									showID={showID}
									loggedIn={!!user}
									userInfo={episodeInfo.get(String(episode.id))}
									checkedValue={episodeCheckedOverrides[String(episode.id)] ?? (episodeInfo.get(String(episode.id))?.score > -1)}
									disabled={disabled || userInfoIsLoading}
									setEpisodeUserStatus={setEpisodesStatus}
									reviewReady={Boolean(showUserInfo)}
									onSelectEpisodes={onSelectEpisodes}
									userWatchedShow={userWatchedShow}
									setSaveEpisodes={setSaveEpisodesLocal}
									onCheckedChange={onCheckedChange}
								/>
							</li>
						))
						.reverse()}
				</ul>
			</EpisodeListPanel>
		</div>
	);
}

export default SeasonBlock;
