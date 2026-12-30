import RequestState from 'ui/RequestState/RequestState';
import {skipToken} from '@reduxjs/toolkit/query';
import {useMediaDetailQuery, useMediaUserInfoQuery, useUpdateMediaTrackingMutation} from 'api/mediaApi';
import SaveDock from '../../shared/SaveDock';
import useSavedValues from 'hooks/useSavedValues';
import useUnsavedChanges, {STATUS_RESET_MESSAGE} from 'hooks/useUnsavedChanges';
import useSerialUpdates from 'hooks/useSerialUpdates';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import MediaSkeleton, {TrackingContent} from '../../shared/MediaDetails/MediaSkeleton';
import {LuArrowUpRight, LuClock, LuStar, LuTv} from 'react-icons/lu';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import ProfileBackgroundButton from 'shared/ProfileBackgroundButton';
import MediaHeading from 'shared/MediaHeading';
import {getUser} from 'reducers/auth';
import {useParams} from 'react-router';
import {openModal} from 'reducers/dialogs';
import Rating from '../../shared/Rating';
import StatusButtonGroup from '../../shared/StatusButtonGroup';
import MediaOverview from '../../shared/MediaDetails/MediaOverview';
import MediaReviews from '../../shared/MediaDetails/MediaReviews';
import SeasonsBlock from './views/SeasonsBlock';
import pluralizeRu from '../../shared/pluralizeRu';
import TmdbRecommendationsBlock from '../../shared/TmdbRecommendationsBlock/TmdbRecommendationsBlock';
import LazyTrailersBlock from '../../shared/LazyTrailersBlock';
import AddToCollectionButton from '../../shared/AddToCollectionButton';
import ItemCollectionsBlock from '../../shared/ItemCollectionsBlock';
import PersonCard, {IPersonCardItem} from '../../shared/PersonCard';
import CastModal from '../../modals/CastModal';
import formatDuration from '../../shared/formatDuration';

import "./show-page.scss";
import LoginForm from '../../modals/LoginForm';
import {TextField} from 'ui/form';
import {savedNotification} from '../../shared/saveNotifications';

function ShowPage() {
	const bem = useBem('show-page');
	const pageRef = useRef<HTMLDivElement>(null);
    const dispatch = useDispatch();
    const [updateMediaTracking] = useUpdateMediaTrackingMutation();
	const user = useSelector(getUser);
	const { showId } = useParams();
	const [review, setReview] = useState("");
	const [pendingEpisodes, setPendingEpisodes] = useState<any[]>([]);
	const [savedEpisodes, setSavedEpisodes] = useState<any[]>([]);
	const [isSaving, setSaving] = useState(false);
	const [isCompleting, setCompleting] = useState(false);
	const [saveError, setSaveError] = useState('');
	const savingRef = useRef(false);
	const sessionRef = useRef(0);
	const reviewInitialized = useRef(false);
	const [userStatus, setUserStatus] = useState("Не смотрел");
	const [userRate, setUserRate] = useState(0);
	const [posterFailed, setPosterFailed] = useState(false);
	const [runtimeInfo, setRuntimeInfo] = useState<any>(null);
	const [seasonsResetKey, setSeasonsResetKey] = useState(0);

    const mediaTarget = showId ? {type: 'show', id: showId} as const : skipToken;
    const {currentData: show, isFetching: isLoading, refetch} = useMediaDetailQuery(mediaTarget);

    const {currentData: userInfoResponse, isLoading: userInfoIsLoading} = useMediaUserInfoQuery(user ? mediaTarget : skipToken);

    const userInfo = useMemo(() => userInfoResponse?.user_info, [userInfoResponse]);
	const {savedValues: savedReview, markSaved: markReviewSaved} = useSavedValues({review: userInfo?.review || ''}, `${user?.id}:${showId}`);
	const confirmedState = useRef({status: 'Не смотрел', score: 0});
	const {sendUpdate, pickFromSnapshot} = useSerialUpdates({type: 'show', id: showId} as const, {
		onSettled: ({data}) => {
			if (data) {
				confirmedState.current = {status: data.status, score: data.score};
				markReviewSaved({review: data.review || ''});
			}
			setUserStatus(confirmedState.current.status);
			setUserRate(confirmedState.current.score);
		},
	});
	const hasReviewChanges = review !== savedReview.review;
	const hasChanges = hasReviewChanges || pendingEpisodes.length > 0;
	const isBusy = isSaving || isCompleting;
	useUnsavedChanges(hasChanges || isBusy);
	useEffect(() => {
		if (!hasChanges) setSaveError('');
	}, [hasChanges]);
	const onEpisodesSaved = useCallback((episodes) => {
		setSavedEpisodes(current => {
			const saved = new Map(current.map(item => [String(item.tmdb_id), item]));
			episodes.forEach(item => {
				const id = String(item.tmdb_id);
				saved.set(id, {
					...saved.get(id),
					...item,
				});
			});
			return Array.from(saved.values());
		});
	}, []);
	const onCompleteShow = useCallback(() => setSavedEpisodes([]), []);

    const friendsInfo = useMemo(() => userInfoResponse?.friends_info, [userInfoResponse]);
    const usersInfo = useMemo(() => userInfoResponse?.users_info, [userInfoResponse]);

    const setShowStatus = useCallback((payload) => {
        sendUpdate(payload, {notify: true}).catch(() => {});
    }, [sendUpdate]);

	useEffect(() => {
        sessionRef.current += 1;
        reviewInitialized.current = false;
        savingRef.current = false;
        setSaving(false);
        setCompleting(false);
        setSaveError('');
        setPendingEpisodes([]);
        setSavedEpisodes([]);
        setReview("");
        setUserStatus("Не смотрел");
        setUserRate(0);
        return () => { sessionRef.current += 1; };
    }, [showId, user?.id]);

	useEffect(() => {
		if (show?.name) {
			document.title = show.name;
		}
	}, [show?.name]);

	useEffect(() => {
		setPosterFailed(false);
		setRuntimeInfo(null);
	}, [showId]);

	useEffect(() => {
        if (!userInfoResponse) return;
        const snapshot = {
            status: userInfo?.status || 'Не смотрел',
            score: userInfo?.status ? userInfo.score : 0,
            review: userInfo?.review || '',
        };
        confirmedState.current = {status: snapshot.status, score: snapshot.score};
        const values = pickFromSnapshot(snapshot);
        if ('status' in values) setUserStatus(values.status);
        if ('score' in values) setUserRate(values.score);
        if (!reviewInitialized.current) {
            reviewInitialized.current = true;
            if ('review' in values) setReview(values.review);
        }
    }, [userInfo, userInfoResponse, pickFromSnapshot]);

	const saveChanges = useCallback(async () => {
		if (savingRef.current || isCompleting || !hasChanges) {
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
				accept: () => onEpisodesSaved(pendingEpisodes),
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
	}, [isCompleting, hasChanges, pendingEpisodes, hasReviewChanges, review, showId, updateMediaTracking, sendUpdate, markReviewSaved, dispatch, onEpisodesSaved]);

	const episodeRuntime = Number(show?.episode_run_time || runtimeInfo?.episodeRuntime || 0);
	const totalRuntime = Number(runtimeInfo?.totalRuntime || 0);
	const remainingRuntime = Number(runtimeInfo?.remainingRuntime || 0);
	const shouldShowRemainingRuntime = user
		&& ["Буду смотреть", "Смотрю", "Посмотрел"].includes(userStatus)
		&& remainingRuntime > 0
		&& remainingRuntime < totalRuntime;
	const overviewPlainText = useMemo(() => String(show?.overview || '')
		.replace(/<[^>]*>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim(), [show?.overview]);

	if (!show) {
		return isLoading
			? <MediaSkeleton page='show-page' />
			: <RequestState status='error'
				message='Не удалось загрузить сериал'
				onRetry={refetch} />;
	}

	const creditTarget = {type: 'show', id: show.id} as const;
	const castPeople = (show.cast_people || []) as IPersonCardItem[];
	const creatorsPeople = (show.creators_people || []) as IPersonCardItem[];
	const visibleCast = castPeople.slice(0, Math.max(4, 8 - creatorsPeople.length));
	const title = show.name || show.original_name;
	const background = show.backdrop_path || show.poster_path;
	const scoreLabel = (show.score / 10).toLocaleString('ru-RU', {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1
	});
	const facts = [
		['Первая серия', show.first_air_date],
		['Последняя серия', show.last_air_date],
		['Весь сериал', totalRuntime > 0 && formatDuration(totalRuntime)],
		['Осталось смотреть', shouldShowRemainingRuntime && formatDuration(remainingRuntime)],
		['Производство', show.production_companies],
	].filter(([, value]) => value);

	function changeStatus(status: string) {
		if (isBusy) {return;}
		if (!user) {
			dispatch(openModal(LoginForm));
			return;
		}
		if (status === 'Не смотрел' && hasChanges) {
			if (!window.confirm(STATUS_RESET_MESSAGE)) {return;}
			setReview(savedReview.review);
			setPendingEpisodes([]);
			setSeasonsResetKey(key => key + 1);
		}
		setUserStatus(status);
		setShowStatus({status});
	}

	return (
		<div ref={pageRef}
			className={bem.block()}>
			{background && (
				<div className={bem.element('ambient')}
					style={{backgroundImage: `url("${background}")`}} />
			)}
			<header className={bem.element('intro')}>
				{show.backdrop_path && (
					<div className={bem.element('backdrop')}
						style={{backgroundImage: `url("${show.backdrop_path}")`}} />
				)}
				<div className={bem.element('poster')}>
					{show.poster_path && !posterFailed
						? (
							<img src={show.poster_path}
								alt=''
								onError={() => setPosterFailed(true)} />
						)
						: <LuTv aria-hidden />}
				</div>
				<div className={bem.element('identity')}>
					<MediaHeading model='show' objectId={show.object_id}>{title}</MediaHeading>
					{show.original_name && show.original_name !== title && <p>{show.original_name}</p>}
					<div className={bem.element('facts')}>
						{show.score > 0 && (
							<span className={bem.element('score')}>
								<LuStar aria-hidden /> <strong>{scoreLabel}</strong> TMDB
							</span>
						)}
						{show.status && <span>{show.status}</span>}
						{show.seasons_count > 0 && (
							<span>{show.seasons_count} {pluralizeRu(show.seasons_count, 'сезон', 'сезона', 'сезонов')}</span>
						)}
						{show.episodes_count > 0 && (
							<span>{show.episodes_count} {pluralizeRu(show.episodes_count, 'серия', 'серии', 'серий')}</span>
						)}
						{episodeRuntime > 0 && <span><LuClock aria-hidden />{episodeRuntime} мин на серию</span>}
						{show.genres && <span className={bem.element('genres')}>{show.genres}</span>}
					</div>
				</div>
				<div className={bem.element('details')}>
					{overviewPlainText && (
						<MediaOverview key={showId}
							className={bem.element('overview')}
							text={overviewPlainText} />
					)}
					<dl className={bem.element('info')}>
						{facts.map(([label, value]) => (
							<div key={label}><dt>{label}</dt><dd>{value}</dd></div>
						))}
					</dl>
					<div className={bem.element('links')}>
						{show.id && <a href={`https://www.themoviedb.org/tv/${show.id}`}
							target='_blank'
							rel='noreferrer'>TMDB <LuArrowUpRight /></a>}
						{show.imdb_id && <a href={`https://www.imdb.com/title/${show.imdb_id}/`}
							target='_blank'
							rel='noreferrer'>IMDb <LuArrowUpRight /></a>}
						{user && background && <ProfileBackgroundButton type='show' objectId={show.object_id} />}
					</div>
				</div>
				<div className={bem.element('tracking')}>
					<TrackingContent loading={userInfoIsLoading}>
						<div className={bem.element('controls', {guest: !user})}>
							<div className={bem.element('selection')}>
								<div className={bem.element('actions')}>
									<StatusButtonGroup
										statuses={['Не смотрел', 'Буду смотреть', 'Смотрю', 'Дропнул', 'Посмотрел']}
										className={bem.element('statuses')}
										userStatus={userStatus}
										disabled={isBusy}
										onChangeStatus={changeStatus}
									/>
									<AddToCollectionButton mediaType='show'
										objectId={show.object_id}
										mediaName={title} />
								</div>
								{user && (
									<div className={bem.element('personal')}>
										<div className={bem.element('stars')}>
											<Rating
												initialRating={userRate}
												disabled={isBusy || userStatus === 'Не смотрел'}
												onChange={score => {
													setUserRate(score);
													setShowStatus({score});
												}}
												className={bem.element('rating')}
											/>
											<span>{userRate > 0 ? `${userRate} / 10` : 'Без оценки'}</span>
										</div>
									</div>
								)}
								{user && (
									<div className={bem.element('review')}>
										<TextField
											value={review}
											inputProps={{'aria-label': 'Мой отзыв о сериале'}}
											placeholder={userStatus === 'Не смотрел'
												? 'Выберите статус, чтобы написать отзыв'
												: 'Ваш отзыв о сериале…'}
											disabled={isBusy || userStatus === 'Не смотрел'}
											onChange={setReview}
										/>
									</div>
								)}
							</div>
							{user && (
								<section className={bem.element('reviews')}
									aria-label='Оценки и отзывы'>
									<MediaReviews
										key={showId}
										mediaType='show'
										friends={friendsInfo}
										users={usersInfo}
									/>
								</section>
							)}
						</div>
					</TrackingContent>
				</div>
			</header>

			<SeasonsBlock
				key={`${showId}:${user?.id}:${seasonsResetKey}`}
				onPendingEpisodesChange={setPendingEpisodes}
				savedEpisodes={savedEpisodes}
				onEpisodesSaved={onEpisodesSaved}
				disabled={isBusy}
				onBusyChange={setCompleting}
				onCompleteShow={onCompleteShow}
				showId={showId}
				seasons={show?.seasons}
				userWatchedShow={userStatus !== 'Не смотрел'}
				defaultEpisodeRuntime={show?.episode_run_time}
				onRuntimeInfoChange={setRuntimeInfo}
			/>

			{(castPeople.length > 0 || creatorsPeople.length > 0) && (
				<section className={bem.element('team')}>
					<div className={bem.element('heading')}>
						<h2>Команда сериала</h2>
						{castPeople.length > visibleCast.length && (
							<button type='button'
								onClick={() => dispatch(openModal(CastModal, {
									people: castPeople,
									creditTarget,
									mediaName: title,
									pageWidth: pageRef.current?.getBoundingClientRect().width,
								}))}>
								Все актёры ({castPeople.length})
							</button>
						)}
					</div>
					<div className={bem.element('people')}>
						{creatorsPeople.map(person => <PersonCard key={`creator-${person.id}`}
							person={person}
							subtitle='Создатель' />)}
						{visibleCast.map(person => <PersonCard key={person.id}
							creditTarget={creditTarget}
							person={person} />)}
					</div>
				</section>
			)}
			<LazyTrailersBlock className={bem.element('trailers')}
				endpoint={`/shows/show/${showId}/trailers/`} />
			<TmdbRecommendationsBlock
				className={bem.element('recommendations')}
				itemType='show'
				title='Рекомендации TMDB'
				endpoint={`/shows/show/${showId}/tmdb_recommendations/`}
			/>
			<ItemCollectionsBlock className={bem.element('collections')}
				mediaType='show'
				objectId={show.object_id} />
			<SaveDock
				visible={!!user && (hasChanges || isSaving)}
				isSaving={isSaving}
				error={saveError}
				disabled={isBusy}
				onSave={saveChanges}
			/>
		</div>
	);
}

export default ShowPage;
