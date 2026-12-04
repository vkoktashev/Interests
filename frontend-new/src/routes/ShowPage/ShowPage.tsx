import RequestState from 'ui/RequestState/RequestState';
import {skipToken} from '@reduxjs/toolkit/query';
import {useMediaDetailQuery, useMediaUserInfoQuery, useUpdateMediaTrackingMutation} from 'api/mediaApi';
import SaveDock from '../../shared/SaveDock';
import useSavedValues from 'hooks/useSavedValues';
import useUnsavedChanges, {STATUS_RESET_MESSAGE} from 'hooks/useUnsavedChanges';
import useSerialUpdates from 'hooks/useSerialUpdates';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import LoadingOverlay from 'ui/LoadingOverlay/LoadingOverlay';
import {SiThemoviedatabase} from 'react-icons/si';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import Loader from 'ui/Loader/Loader';
import {useParams} from 'react-router';
import {openModal} from 'reducers/dialogs';
import Rating from '../../shared/Rating';
import StatusButtonGroup from '../../shared/StatusButtonGroup';
import FriendsActivity from '../../shared/FriendsActivity';
import SeasonsBlock from './views/SeasonsBlock';
import ScoreBlock from '../../shared/ScoreBlock';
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

/**
 * Основная страница приложения
 */
function ShowPage(props) {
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
	const [isOverviewExpanded, setOverviewExpanded] = useState(false);
	const [isMobileViewport, setIsMobileViewport] = useState(false);
	const [runtimeInfo, setRuntimeInfo] = useState<any>(null);
	const [seasonsResetKey, setSeasonsResetKey] = useState(0);

    const mediaTarget = showId ? {type: 'show', id: showId} as const : skipToken;
    const {currentData: show, isLoading, refetch} = useMediaDetailQuery(mediaTarget);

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
			episodes.forEach(item => saved.set(String(item.tmdb_id), item));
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
		setOverviewExpanded(false);
		setRuntimeInfo(null);
	}, [showId]);

	useEffect(() => {
		const updateViewport = () => {
			if (typeof window === 'undefined') {
				return;
			}
			setIsMobileViewport(window.innerWidth <= 760);
		};

		updateViewport();
		window.addEventListener('resize', updateViewport);
		return () => window.removeEventListener('resize', updateViewport);
	}, []);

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
	const infoRows = useMemo(() => ([
        {label: 'Жанр', value: show?.genres},
        {label: 'Компания', value: show?.production_companies},
        {label: 'Первая серия', value: show?.first_air_date},
        {label: 'Последняя серия', value: show?.last_air_date},
        {
            label: 'Длительность серии',
            value: episodeRuntime
                ? `${episodeRuntime} мин`
                : '',
        },
        {
            label: 'Длительность сериала',
            value: runtimeInfo?.totalRuntime
                ? formatDuration(runtimeInfo.totalRuntime)
                : '',
        },
        {
            label: 'Осталось смотреть',
            value: shouldShowRemainingRuntime
                ? formatDuration(runtimeInfo.remainingRuntime)
                : '',
        },
        {label: 'Количество сезонов', value: show?.seasons_count},
        {label: 'Количество серий', value: show?.episodes_count},
        {label: 'Статус', value: show?.status},
    ]).filter(item => Boolean(item.value)), [
        show?.genres,
        show?.production_companies,
        show?.first_air_date,
        show?.last_air_date,
        show?.episode_run_time,
        episodeRuntime,
        runtimeInfo,
        shouldShowRemainingRuntime,
        show?.seasons_count,
        show?.episodes_count,
        show?.status,
    ]);

    const overviewPlainText = useMemo(
        () => String(show?.overview || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
        [show?.overview]
    );
    const canCollapseOverview = overviewPlainText.length > 420;
    const castPeople = (show?.cast_people || []) as IPersonCardItem[];
    const creatorsPeople = (show?.creators_people || []) as IPersonCardItem[];
    const peopleLimit = 7;
    const visibleCreators = creatorsPeople.slice(0, peopleLimit);
    const visibleCast = castPeople.slice(0, Math.max(0, peopleLimit - visibleCreators.length));

    if (!show) {
        return isLoading ? <Loader /> : <RequestState status='error' message='Не удалось загрузить сериал' onRetry={refetch} />;
    }

	return (
		<div ref={pageRef} className={bem.block()}>
			<div
                className={bem.element('background')}
                style={{ backgroundImage: `url(${show?.backdrop_path})` }}
            />
			<LoadingOverlay
                active={isLoading}
                spinner
                text='Загрузка...'
            >
				<div className={bem.element('body')}>
					<div className={bem.element('header')}>
						<div className={bem.element('poster')}>
							<img
                                src={show?.poster_path}
                                className={bem.element('poster-img')}
                                alt=''
                            />
						</div>
						<div className={bem.element('info')}>
							<div className={bem.element('title-row')}>
								<div className={bem.element('title-block')}>
									<h1 className={bem.element('info-header')}>
										{show?.name}
									</h1>
                                    {!!show?.original_name && show?.original_name !== show?.name && (
									    <div className={bem.element('info-subheader')}>
										    {show?.original_name}
									    </div>
                                    )}
								</div>
								<div className={bem.element('title-actions')}>
									<AddToCollectionButton
										mediaType='show'
										objectId={show.object_id}
										mediaName={show.name}
									/>
									<ScoreBlock
										score={show?.score}
										text='TMDB score'
										className={bem.element('info-score')}
									/>
								</div>
							</div>

							<div className={bem.element('info-panel')}>
								<div className={bem.element('info-list')}>
                                    {infoRows.map(item => (
                                        <div key={String(item.label)} className={bem.element('info-row')}>
                                            <span className={bem.element('info-row-label')}>{item.label}</span>
                                            <span className={bem.element('info-row-value')}>{item.value}</span>
                                        </div>
                                    ))}
                                </div>

								{!!show?.id && (
									<div className={bem.element('resource-group')}>
										<div className={bem.element('resource-group-label')}>Контент</div>
										<div className={bem.element('media-links')}>
											<a
												className={bem.element('media-link', {tmdb: true})}
												href={`https://www.themoviedb.org/tv/${show.id}`}
												target='_blank'
												rel='noreferrer'
												title='TMDB'
												aria-label='Открыть на TMDB'
											>
												<SiThemoviedatabase className={bem.element('media-link-icon')} />
											</a>
											{!!show?.imdb_id && (
												<a
													className={bem.element('media-link', {imdb: true})}
													href={`https://www.imdb.com/title/${show.imdb_id}/`}
													target='_blank'
													rel='noreferrer'
													title='IMDb'
													aria-label='Открыть на IMDb'
												>
													<span className={bem.element('media-link-label')}>IMDb</span>
												</a>
											)}
										</div>
									</div>
								)}
							</div>

							<div className={bem.element('actions')}>
								<LoadingOverlay
									active={userInfoIsLoading && !isLoading}
									spinner
									text='Загрузка...'
								>
									<div className={bem.element('actions-group')}>
                                        <div className={bem.element('actions-rating')}>
										<Rating
											initialRating={userRate}
											readonly={isBusy || !user}
											disabled={!!user && userStatus === "Не смотрел"}
											onChange={(score) => {
												if (!user) {
													dispatch(openModal(LoginForm));
												} else {
													setUserRate(score);
													setShowStatus({ score: score });
												}
											}}
											className={bem.element('rating')}
										/>
                                        </div>
                                        <div className={bem.element('actions-statuses')}>
										<StatusButtonGroup
											statuses={["Не смотрел", "Буду смотреть", "Смотрю", "Дропнул", "Посмотрел"]}
											className={bem.element('info-statuses')}
											userStatus={userStatus}
											onChangeStatus={(status) => {
                                                if (isBusy) return;
                                                if (status === "Не смотрел" && hasChanges) {
                                                    if (!window.confirm(STATUS_RESET_MESSAGE)) {
                                                        return;
                                                    }
                                                    setReview(savedReview.review);
                                                    setPendingEpisodes([]);
                                                    setSeasonsResetKey(key => key + 1);
                                                }
												if (!user) {
													dispatch(openModal(LoginForm));
												} else {
													setUserStatus(status);
													setShowStatus({ status: status });

												}
											}}
										/>
                                        </div>
									</div>
								</LoadingOverlay>
							</div>
						</div>
					</div>

                    {(castPeople.length > 0 || creatorsPeople.length > 0) && (
                        <section className={bem.element('people')}>
                            <div className={bem.element('people-head')}>
                                <div className={bem.element('people-title')}>Команда сериала</div>
                                {castPeople.length > visibleCast.length && (
                                    <button
                                        type='button'
                                        className={bem.element('people-all')}
                                        onClick={() => dispatch(openModal(CastModal, {
                                            people: castPeople,
                                            mediaName: show?.name,
                                            pageWidth: pageRef.current?.getBoundingClientRect().width,
                                        }))}
                                    >
                                        Все актёры
                                        <span className={bem.element('people-count')}>{castPeople.length}</span>
                                    </button>
                                )}
                            </div>

                            <div className={bem.element('people-line')}>
                                {visibleCreators.length > 0 && (
                                    <div
                                        className={bem.element('people-group', {creators: true})}
                                        style={{'--people-count': visibleCreators.length} as React.CSSProperties}
                                    >
                                        <div className={bem.element('people-group-title')}>Создатели</div>
                                        <div className={bem.element('people-group-list')}>
                                            {visibleCreators.map(person => (
                                                <PersonCard
                                                    key={person.id}
                                                    person={person}
                                                    subtitle='Создатель'
                                                    compact
                                                />
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {visibleCast.length > 0 && (
                                    <div
                                        className={bem.element('people-group', {cast: true})}
                                        style={{'--people-count': visibleCast.length} as React.CSSProperties}
                                    >
                                        <div className={bem.element('people-group-title')}>Актёры</div>
                                        <div className={bem.element('people-group-list')}>
                                            {visibleCast.map(person => (
                                                <PersonCard key={person.id} person={person} compact />
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </section>
                    )}

					<LazyTrailersBlock
                        className={bem.element('media-card')}
                        endpoint={`/shows/show/${showId}/trailers/`}
                        isMobileViewport={isMobileViewport}
                    />

					<div className={bem.element('overview')}>
                        <div className={bem.element('content-grid')}>
                            <div className={bem.element('main-column')}>
                                <section className={bem.element('content-card', {description: true})}>
                                    <h3 className={bem.element('overview-header')}>Описание</h3>
                                    <div
                                        className={bem.element('overview-content', {
                                            collapsed: canCollapseOverview && !isOverviewExpanded,
                                        })}
                                        dangerouslySetInnerHTML={{ __html: show?.overview }}
                                    />
                                    <div className={bem.element('overview-actions')} hidden={!canCollapseOverview}>
                                        <button
                                            type='button'
                                            className={bem.element('overview-toggle')}
                                            onClick={() => setOverviewExpanded(prev => !prev)}
                                        >
                                            {isOverviewExpanded ? 'Свернуть' : 'Показать полностью'}
                                        </button>
                                    </div>
                                </section>

                                <section className={bem.element('content-card', {seasons: true})}>
                                    <h3 className={bem.element('seasons-header')}>Список серий</h3>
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
                                        userWatchedShow={userStatus !== "Не смотрел"}
                                        defaultEpisodeRuntime={show?.episode_run_time}
                                        onRuntimeInfoChange={setRuntimeInfo}
                                    />
                                </section>

                                <section className={bem.element('content-card', {review: true})} hidden={!user}>
                                    <h3 className={bem.element('review-header')}>Отзыв</h3>
                                    <LoadingOverlay
                                        active={userInfoIsLoading && !isLoading}
                                        spinner
                                        text='Загрузка...'
                                    >
                                        <div className={bem.element('review-body')}>
                                            <TextField
                                                value={review}
                                                placeholder={userStatus === "Не смотрел" ? 'Выберите статус, чтобы написать отзыв' : 'Напишите отзыв…'}
                                                disabled={isBusy || userStatus === "Не смотрел"}
                                                onChange={(value) => setReview(value)}
                                            />
                                        </div>
                                    </LoadingOverlay>
                                </section>

                                <TmdbRecommendationsBlock
                                    className={bem.element('content-card', {tmdbRecommendations: true})}
                                    itemType='show'
                                    title='Рекомендации TMDB'
                                    endpoint={`/shows/show/${showId}/tmdb_recommendations/`}
                                />
                            </div>

                            <div className={bem.element('side-column')}>
                                <section className={bem.element('content-card', {friends: true})} hidden={!user}>
                                    <h4 className={bem.element('friends-header')}>Отзывы друзей</h4>
                                    {friendsInfo?.length > 0 ? (
                                        <FriendsActivity info={friendsInfo} />
                                    ) : (
                                        <div className={bem.element('friends-empty')}>
                                            Никто из друзей ещё не смотрел этот сериал
                                        </div>
                                    )}
                                </section>

                                <section className={bem.element('content-card', {friends: true})} hidden={!user}>
                                    <h4 className={bem.element('friends-header')}>Отзывы пользователей</h4>
                                    {usersInfo?.length > 0 ? (
                                        <FriendsActivity info={usersInfo} />
                                    ) : (
                                        <div className={bem.element('friends-empty')}>
                                            Другие пользователи ещё не смотрели этот сериал
                                        </div>
                                    )}
                                </section>

                                <ItemCollectionsBlock
                                    className={bem.element('content-card', {collections: true})}
                                    mediaType='show'
                                    objectId={show.object_id}
                                />

                            </div>
                        </div>
						<SaveDock
							visible={hasChanges || isSaving}
							isSaving={isSaving}
							disabled={isBusy}
							error={saveError}
							onSave={saveChanges}
						/>
					</div>
				</div>
			</LoadingOverlay>
		</div>
	);
}

export default ShowPage;
