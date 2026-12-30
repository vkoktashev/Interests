import RequestState from 'ui/RequestState/RequestState';
import {skipToken} from '@reduxjs/toolkit/query';
import {useMediaDetailQuery, useMediaUserInfoQuery, useUpdateMediaTrackingMutation} from 'api/mediaApi';
import SaveDock from '../../shared/SaveDock';
import useUnsavedChanges from 'hooks/useUnsavedChanges';
import useSavedValues from 'hooks/useSavedValues';
import useSerialUpdates from 'hooks/useSerialUpdates';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import MediaHeading from 'shared/MediaHeading';
import {getUser} from 'reducers/auth';
import {useParams} from 'react-router';
import {Link} from 'ui/Link';

import LazyTrailersBlock from '../../shared/LazyTrailersBlock';
import {ROUTE_SHOW} from 'routing/paths';
import MediaOverview from '../../shared/MediaDetails/MediaOverview';
import ShowDirectors from '../../shared/ShowDetails/ShowDirectors';
import ShowCast from '../../shared/ShowDetails/ShowCast';
import ShowReviews from '../../shared/ShowDetails/ShowReviews';
import ShowDetailSkeleton from '../../shared/ShowDetails/ShowDetailSkeleton';
import pluralizeRu from '../../shared/pluralizeRu';
import formatDuration from '../../shared/formatDuration';
import {LuCalendarDays, LuChevronRight, LuClock, LuListVideo} from 'react-icons/lu';
import SeasonEpisodes, {type SeasonEpisode} from './SeasonEpisodes';
import './season-page.scss';
import {setSaveEpisodes} from 'reducers/ui';
import {saveFailedNotification, savedNotification} from '../../shared/saveNotifications';

function SeasonPage() {
	const bem = useBem('season-page');
	const pageRef = useRef<HTMLDivElement>(null);
	const dispatch = useDispatch();
	const [updateMediaTracking] = useUpdateMediaTrackingMutation();
	const user = useSelector(getUser);
	const {showId, showSeasonId} = useParams();

	const [review, setReview] = useState('');
	const [userRate, setUserRate] = useState(0);
	const [posterFailed, setPosterFailed] = useState(false);
	const [isSaving, setSaving] = useState(false);
	const [isEpisodeSaving, setEpisodeSaving] = useState(false);
	const isBusy = isSaving || isEpisodeSaving;
	const savingRef = useRef(false);
	const sessionRef = useRef(0);
	const reviewInitialized = useRef(false);
	const [saveError, setSaveError] = useState('');
	const [savedEpisodeOverrides, setSavedEpisodeOverrides] = useState<Record<string, any>>({});
	const [episodeCheckedOverrides, setEpisodeCheckedOverrides] = useState<Record<string, boolean>>({});

	const mediaTarget = showId && showSeasonId ? {type: 'show', id: showId, season: showSeasonId} as const : skipToken;
	const {currentData: showSeason, isFetching, refetch} = useMediaDetailQuery(mediaTarget);

	const {
		currentData: userInfoResponse,
		isLoading: userInfoIsLoading,
	} = useMediaUserInfoQuery(user ? mediaTarget : skipToken);

	const userInfo = useMemo(() => userInfoResponse?.user_info, [userInfoResponse]);
	const {savedValues: savedReview, markSaved: markReviewSaved} = useSavedValues({review: userInfo?.review || ''}, `${user?.id}:${showId}:${showSeasonId}`);
	const hasReviewChanges = review !== savedReview.review;

	const friendsInfo = useMemo(() => userInfoResponse?.friends_info, [userInfoResponse]);
	const usersInfo = useMemo(() => userInfoResponse?.users_info, [userInfoResponse]);
	const userWatchedShow = useMemo(() => userInfoResponse?.user_watched_show, [userInfoResponse]);

	const confirmedRate = useRef(0);
	const {sendUpdate, pickFromSnapshot} = useSerialUpdates({type: 'show', id: showId, season: showSeasonId} as const, {
		onSettled: ({data}) => {
			if (data) {
				confirmedRate.current = data.score || 0;
				markReviewSaved({review: data.review || ''});
			}
			setUserRate(confirmedRate.current);
		},
	});

	const setShowSeasonStatus = useCallback((payload) => {
		sendUpdate(payload, {notify: true}).catch(() => {});
	}, [sendUpdate]);

	useEffect(() => {
		sessionRef.current += 1;
		reviewInitialized.current = false;
		savingRef.current = false;
		setSaving(false);
		setEpisodeSaving(false);
		setSaveError('');
		setSavedEpisodeOverrides({});
		setReview('');
		setUserRate(0);
		setEpisodeCheckedOverrides({});
		return () => { sessionRef.current += 1; };
	}, [showId, showSeasonId, user?.id]);

	useEffect(() => {
		dispatch(setSaveEpisodes(false));
		return () => {
			dispatch(setSaveEpisodes(false));
		};
	}, [dispatch, showId, showSeasonId]);

	useEffect(() => {
		if (showSeason?.show?.tmdb_name && showSeason?.name) {
			document.title = `${showSeason.show.tmdb_name} - ${showSeason.name}`;
		}
	}, [showSeason?.name, showSeason?.show?.tmdb_name]);

	useEffect(() => {
		setPosterFailed(false);
	}, [showId, showSeasonId]);

	const episodes: SeasonEpisode[] = showSeason?.episodes || [];
	const duration = episodes.every(episode => episode.runtime > 0)
		? episodes.reduce((sum, episode) => sum + episode.runtime, 0)
		: 0;

	const overviewPlainText = useMemo(
		() => String(showSeason?.overview || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
		[showSeason?.overview]
	);
	const episodeUserInfo = useMemo(() => {
		const info = new Map<string, any>((userInfoResponse?.episodes_user_info || []).map(item => [String(item.tmdb_id), item]));
		Object.entries(savedEpisodeOverrides).forEach(([id, item]) => info.set(id, {...info.get(id), ...item}));
		return info;
	}, [userInfoResponse, savedEpisodeOverrides]);

	const pendingEpisodes = useMemo(() => (showSeason?.episodes || []).flatMap(episode => {
		const id = String(episode.id);
		const persisted = episodeUserInfo.get(id)?.score > -1;
		const checked = episodeCheckedOverrides[id] ?? persisted;
		return checked === persisted ? [] : [{tmdb_id: episode.id, score: checked ? 0 : -1}];
	}), [showSeason, episodeUserInfo, episodeCheckedOverrides]);
	const hasChanges = pendingEpisodes.length > 0 || hasReviewChanges;
	useUnsavedChanges(hasChanges || isBusy);
	useEffect(() => {
		if (!hasChanges) setSaveError('');
	}, [hasChanges]);

	useEffect(() => {
		confirmedRate.current = userInfo?.score || 0;
		const values = pickFromSnapshot({score: confirmedRate.current, review: userInfo?.review || ''});
		if ('score' in values) setUserRate(values.score);
		if (userInfoResponse && !reviewInitialized.current) {
			reviewInitialized.current = true;
			if ('review' in values) setReview(values.review);
		}
	}, [userInfoResponse, userInfo, pickFromSnapshot]);

	const checkEpisodes = useCallback((changes: Record<string, boolean>) => {
		dispatch(setSaveEpisodes(true));
		setEpisodeCheckedOverrides(prev => ({...prev, ...changes}));
	}, [dispatch]);

	const updateEpisode = useCallback(async (id: number, change: {score: number} | {review: string}) => {
		const session = sessionRef.current;
		setEpisodeSaving(true);
		try {
			await updateMediaTracking({
				target: {
					type: 'show',
					id: showId,
				},
				action: 'episodes',
				update: {episodes: [{
					tmdb_id: id,
					...change,
				}]},
			}).unwrap();
			if (session !== sessionRef.current) {return;}
			dispatch(savedNotification());
			if ('score' in change) {
				setEpisodeCheckedOverrides(current => {
					const next = {...current};
					delete next[id];
					return next;
				});
			}
			setSavedEpisodeOverrides(current => ({
				...current,
				[id]: {
					...current[id],
					...change,
				},
			}));
		} catch (error) {
			if ('review' in change) {throw error;}
			dispatch(saveFailedNotification());
		} finally {
			if (session === sessionRef.current) {setEpisodeSaving(false);}
		}
	}, [showId, updateMediaTracking, dispatch]);

	const saveChanges = useCallback(async () => {
		if (savingRef.current || isEpisodeSaving || !hasChanges) {
			return;
		}
		savingRef.current = true;
		setSaving(true);
		setSaveError('');
		const session = sessionRef.current;
		const requests: Array<{label: string; save: () => Promise<any>; accept: () => void}> = [];
		if (pendingEpisodes.length > 0) {
			requests.push({
				label: 'отметки серий',
				save: () => updateMediaTracking({target: {type: 'show', id: showId}, action: 'episodes', update: {episodes: pendingEpisodes}}).unwrap(),
				accept: () => {
					setSavedEpisodeOverrides(current => {
						const next = {...current};
						pendingEpisodes.forEach(item => { next[String(item.tmdb_id)] = {...episodeUserInfo.get(String(item.tmdb_id)), ...item}; });
						return next;
					});
					setEpisodeCheckedOverrides({});
					dispatch(setSaveEpisodes(false));
				},
			});
		}
		if (hasReviewChanges) {
			requests.push({
				label: 'отзыв',
				save: () => sendUpdate({review}),
				accept: () => markReviewSaved({review}),
			});
		}
		const results = await Promise.all(requests.map(async request => {
			try {
				await request.save();
				return true;
			} catch {
				return false;
			}
		}));
		if (session !== sessionRef.current) {
			return;
		}
		const succeeded: string[] = [];
		const failed: string[] = [];
		requests.forEach((request, index) => {
			if (results[index]) {
				request.accept();
				succeeded.push(request.label);
			} else {
				failed.push(request.label);
			}
		});
		if (failed.length > 0) {
			setSaveError(`${succeeded.length ? `Сохранено: ${succeeded.join(', ')}. ` : ''}Не удалось сохранить: ${failed.join(', ')}. Повторите сохранение.`);
		} else {
			dispatch(savedNotification());
		}
		savingRef.current = false;
		setSaving(false);
	}, [isEpisodeSaving, hasChanges, pendingEpisodes, hasReviewChanges, review, showId, updateMediaTracking, sendUpdate, dispatch, episodeUserInfo, markReviewSaved]);

	if (!showSeason) {
		return isFetching ? <ShowDetailSkeleton page='season-page' /> : <RequestState status='error' message='Не удалось загрузить сезон' onRetry={refetch} />;
	}

	const {show, name, poster_path, directors, air_date} = showSeason;
	const castPeople = showSeason.cast_people || [];
	const background = show?.tmdb_backdrop_path || poster_path;
	const seasonName = Number(showSeasonId) === 0 ? 'Спецвыпуски' : `Сезон ${showSeasonId}`;
	const poster = posterFailed ? null : poster_path || show?.tmdb_poster_path;
	const canTrack = Boolean(user && userWatchedShow);

	return (
		<div ref={pageRef} className={bem.block()}>
			{background && (
				<div className={bem.element('ambient')}
					style={{backgroundImage: `url("${background}")`}} />
			)}
			<header className={bem.element('hero')}>
				{background && (
					<div className={bem.element('backdrop')}
						style={{backgroundImage: `url("${background}")`}} />
				)}
				<nav className={bem.element('path')} aria-label='Навигация по сериалу'>
					<Link toRoute={ROUTE_SHOW} toRouteParams={{showId}}>
						{show?.tmdb_name || show?.tmdb_original_name || 'Сериал'}
						{show?.tmdb_name && show.tmdb_original_name && show.tmdb_original_name !== show.tmdb_name && (
							<span className={bem.element('original')}>{show.tmdb_original_name}</span>
						)}
					</Link>
					<span className={bem.element('position')}>
						<LuChevronRight aria-hidden />
						<span aria-current='page'>{seasonName}</span>
					</span>
				</nav>

				<div className={bem.element('intro', {plain: !poster})}>
					{poster && <img className={bem.element('poster')} src={poster} alt='' onError={() => setPosterFailed(true)} />}
					<div className={bem.element('details')}>
						<MediaHeading model='season' objectId={showSeason.object_id}>{name || seasonName}</MediaHeading>
						<div className={bem.element('facts')}>
							{air_date && <span><LuCalendarDays aria-hidden />{air_date}</span>}
							<span><LuListVideo aria-hidden />{episodes.length} {pluralizeRu(episodes.length, 'серия', 'серии', 'серий')}</span>
							{duration > 0 && <span><LuClock aria-hidden />{formatDuration(duration)}</span>}
						</div>
					</div>
					{(overviewPlainText || directors || showSeason.directors_people?.length > 0) && (
						<div className={bem.element('about')}>
							{overviewPlainText && (
								<MediaOverview key={showSeason.id}
									className={bem.element('overview')}
									text={overviewPlainText} />
							)}
							<ShowDirectors
							className={bem.element('credits')}
							people={showSeason.directors_people}
							fallback={directors}
						/>
						</div>
					)}
				</div>
			</header>

			<ShowReviews
				key={`reviews-${showSeason.id}`}
				showId={showId}
				loading={userInfoIsLoading}
				canReview={canTrack}
				friends={friendsInfo}
				users={usersInfo}
				score={userRate}
				onScore={score => {
					setUserRate(score);
					setShowSeasonStatus({score});
				}}
				review={review}
				onReview={setReview}
				disabled={isBusy}
			/>
			<SeasonEpisodes
				key={`episodes-${showSeason.id}`}
				showId={showId}
				episodes={episodes}
				canTrack={canTrack}
				disabled={isBusy}
				userInfo={episodeUserInfo}
				overrides={episodeCheckedOverrides}
				onCheck={checkEpisodes}
				onUpdate={updateEpisode}
			/>
			<ShowCast
				people={castPeople}
				fallback={showSeason.cast}
				mediaName={[show?.tmdb_name, name || seasonName].filter(Boolean).join(' · ')}
				pageRef={pageRef}
			/>
			<LazyTrailersBlock
				className={bem.element('trailers')}
				endpoint={`/shows/show/${showId}/season/${showSeasonId}/trailers/`}
			/>
			<SaveDock
				visible={hasChanges || isSaving}
				isSaving={isSaving}
				disabled={isBusy}
				error={saveError}
				onSave={saveChanges}
			/>
		</div>
	);
}

export default SeasonPage;
