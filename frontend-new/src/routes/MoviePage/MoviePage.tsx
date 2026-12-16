import {skipToken} from '@reduxjs/toolkit/query';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {LuArrowUpRight, LuClock, LuFilm, LuStar} from 'react-icons/lu';
import {useParams} from 'react-router';

import {useMediaDetailQuery, useMediaUserInfoQuery} from 'api/mediaApi';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import useSavedValues from 'hooks/useSavedValues';
import useSerialUpdates from 'hooks/useSerialUpdates';
import useUnsavedChanges, {STATUS_RESET_MESSAGE} from 'hooks/useUnsavedChanges';
import {getUser} from 'reducers/auth';
import {openModal} from 'reducers/dialogs';
import Loader from 'ui/Loader/Loader';
import LoadingOverlay from 'ui/LoadingOverlay/LoadingOverlay';
import RequestState from 'ui/RequestState/RequestState';
import {TextField} from 'ui/form';

import CastModal from '../../modals/CastModal';
import LoginForm from '../../modals/LoginForm';
import AddToCollectionButton from '../../shared/AddToCollectionButton';
import CategoriesTab from '../../shared/CategoriesTab';
import ItemCollectionsBlock from '../../shared/ItemCollectionsBlock';
import LazyTrailersBlock from '../../shared/LazyTrailersBlock';
import PersonCard, {IPersonCardItem} from '../../shared/PersonCard';
import Rating from '../../shared/Rating';
import SaveDock from '../../shared/SaveDock';
import StatusButtonGroup from '../../shared/StatusButtonGroup';
import TmdbRecommendationsBlock from '../../shared/TmdbRecommendationsBlock/TmdbRecommendationsBlock';
import formatDuration from '../../shared/formatDuration';
import MovieReviews from './MovieReviews';
import './movie-page.scss';

export function MoviePage() {
	const bem = useBem('movie-page');
	const pageRef = useRef<HTMLDivElement>(null);
	const user = useSelector(getUser);
	const dispatch = useDispatch();
	const movieId = useParams().movieId;
	const [review, setReview] = useState('');
	const [userStatus, setUserStatus] = useState('Не смотрел');
	const [userRate, setUserRate] = useState(0);
	const [userWatchCount, setUserWatchCount] = useState(0);
	const [isOverviewExpanded, setOverviewExpanded] = useState(false);
	const [posterFailed, setPosterFailed] = useState(false);
	const [activityTab, setActivityTab] = useState<string | null>(null);

	const mediaTarget = movieId
		? {
			type: 'movie',
			id: movieId
		} as const
		: skipToken;
	const {currentData: movie, isFetching, refetch} = useMediaDetailQuery(mediaTarget);

	const {currentData: userInfoResponse, isLoading: userInfoIsLoading} = useMediaUserInfoQuery(user ? mediaTarget : skipToken);
	const userInfo = useMemo(() => userInfoResponse?.user_info, [userInfoResponse]);
	const {savedValues: savedReview, markSaved: markReviewSaved} = useSavedValues({review: userInfo?.review || ''}, `${user?.id}:${movieId}`);
	const confirmedState = useRef({
		status: 'Не смотрел',
		score: 0,
		watchCount: 0
	});
	const {sendUpdate, pickFromSnapshot} = useSerialUpdates({
		type: 'movie',
		id: movieId
	} as const, {
		onSettled: ({data}) => {
			if (data) {
				confirmedState.current = {
					status: data.status,
					score: data.score,
					watchCount: data.watch_count || 0
				};
				markReviewSaved({review: data.review || ''});
			}
			setUserStatus(confirmedState.current.status);
			setUserRate(confirmedState.current.score);
			setUserWatchCount(confirmedState.current.watchCount);
		},
	});
	const [saveError, setSaveError] = useState('');
	const hasReviewChanges = review !== savedReview.review;
	useUnsavedChanges(hasReviewChanges);
	useEffect(() => {
		if (!hasReviewChanges) {
			setSaveError('');
		}
	}, [hasReviewChanges]);
	const [isSaving, setSaving] = useState(false);


	const saveReview = useCallback(async () => {
		setSaving(true);
		setSaveError('');
		try {
			await sendUpdate({review}, {notify: true});
			markReviewSaved({review});
		} catch {
			setSaveError('Не удалось сохранить отзыв. Повторите сохранение.');
		} finally {
			setSaving(false);
		}
	}, [sendUpdate, review, markReviewSaved]);

	const friendsInfo = useMemo(() => userInfoResponse?.friends_info, [userInfoResponse]);
	const usersInfo = useMemo(() => userInfoResponse?.users_info, [userInfoResponse]);

	const setMovieStatus = useCallback((payload) => {
		sendUpdate(payload, {notify: true})
			.catch(() => {});
	}, [sendUpdate]);

	useEffect(() => {
		setReview('');
		setUserStatus('Не смотрел');
		setUserRate(0);
		setUserWatchCount(0);
	}, [movieId]);

	useEffect(() => {
		if (!user) {
			setReview('');
			setUserRate(0);
			setUserStatus('Не смотрел');
			setUserWatchCount(0);
		}
	}, [user]);

	useEffect(() => {
		if (movie?.name) {
			document.title = movie.name;
		}
	}, [movie?.name]);

	useEffect(() => {
		setOverviewExpanded(false);
		setPosterFailed(false);
		setActivityTab(null);
	}, [movieId]);

	useEffect(
		() => {
			const snapshot = userInfo?.status
				? {
					status: userInfo.status,
					score: userInfo.score,
					watch_count: userInfo.watch_count || 0,
					review: userInfo.review || ''
				}
				: {
					status: 'Не смотрел',
					score: 0,
					watch_count: 0,
					review: ''
				};
			confirmedState.current = {
				status: snapshot.status,
				score: snapshot.score,
				watchCount: snapshot.watch_count
			};
			const values = pickFromSnapshot(snapshot);
			if ('status' in values) {
				setUserStatus(values.status);
			}
			if ('score' in values) {
				setUserRate(values.score);
			}
			if ('watch_count' in values) {
				setUserWatchCount(values.watch_count);
			}
			if ('review' in values) {
				setReview(values.review);
			}
		},
		// eslint-disable-next-line
		[userInfo]
	);

	const overviewPlainText = useMemo(
		() => String(movie?.overview || '')
			.replace(/<[^>]*>/g, ' ')
			.replace(/\s+/g, ' ')
			.trim(),
		[movie?.overview]
	);
	const canCollapseOverview = overviewPlainText.length > 420;
	const castPeople = (movie?.cast_people || []) as IPersonCardItem[];
	const directorsPeople = (movie?.directors_people || []) as IPersonCardItem[];
	const visibleCast = castPeople.slice(0, Math.max(4, 8 - directorsPeople.length));
	const activeTab = activityTab ?? (friendsInfo?.length || !usersInfo?.length ? 'Друзья' : 'Пользователи');
	const activity = activeTab === 'Друзья' ? friendsInfo : usersInfo;

	if (!movie) {
		return isFetching
			? <Loader />
			: <RequestState status='error'
				message='Не удалось загрузить фильм'
				onRetry={refetch} />;
	}

	const age = String(movie.age_rating || '')
		.trim();
	const title = movie.name || movie.original_name;
	const background = movie.backdrop_path || movie.poster_path;
	const scoreLabel = (movie.score / 10).toLocaleString('ru-RU', {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1
	});
	const facts = [
		['Премьера', movie.release_date],
		['Цифровой релиз', movie.digital_release_date],
		['Производство', movie.production_companies],
		['Режиссёр', !directorsPeople.length && movie.directors],
		['В ролях', !castPeople.length && movie.cast],
	].filter(([, value]) => value);

	function changeStatus(status: string) {
		if (!user) {
			dispatch(openModal(LoginForm));
			return;
		}
		if (status === 'Не смотрел' && hasReviewChanges) {
			if (!window.confirm(STATUS_RESET_MESSAGE)) {
				return;
			}
			setReview(savedReview.review);
		}
		const watchCount = status === 'Посмотрел' ? Math.max(userWatchCount, 1) : userWatchCount;
		setUserStatus(status);
		setUserWatchCount(watchCount);
		setMovieStatus({
			status,
			watch_count: watchCount
		});
	}

	function changeCount(count: number) {
		setUserWatchCount(count);
		setMovieStatus({watch_count: count});
	}

	return (
		<div ref={pageRef}
			className={bem.block()}>
			{background && (
				<div className={bem.element('ambient')}
					style={{backgroundImage: `url("${background}")`}} />
			)}
			<header className={bem.element('intro')}>
				{movie.backdrop_path && (
					<div className={bem.element('backdrop')}
						style={{backgroundImage: `url("${movie.backdrop_path}")`}} />
				)}
				<div className={bem.element('poster')}>
					{movie.poster_path && !posterFailed
						? (
							<img src={movie.poster_path}
								alt=''
								onError={() => setPosterFailed(true)} />
						)
						: <LuFilm aria-hidden />}
				</div>
				<div className={bem.element('identity')}>
					<h1>{title}</h1>
					{movie.original_name && movie.original_name !== title && <p>{movie.original_name}</p>}
					<div className={bem.element('facts')}>
						{movie.score > 0 && (
							<span className={bem.element('score')}>
								<LuStar aria-hidden /> <strong>{scoreLabel}</strong> TMDB
							</span>
						)}
						{movie.runtime > 0 && <span><LuClock aria-hidden />{formatDuration(movie.runtime)}</span>}
						{age && <span className={bem.element('age')}>{/^\d+$/.test(age) ? age + '+' : age}</span>}
						{movie.genres && <span>{movie.genres}</span>}
					</div>
				</div>
				<div className={bem.element('details')}>
					{movie.tagline && <p className={bem.element('tagline')}>{movie.tagline}</p>}
					{overviewPlainText && (
						<div className={bem.element('overview')}>
							<p>{canCollapseOverview && !isOverviewExpanded
								? overviewPlainText.slice(0, 400)
									.replace(/\s+\S*$/, '') + '…'
								: overviewPlainText}</p>
							{canCollapseOverview && (
								<button type='button'
									aria-expanded={isOverviewExpanded}
									onClick={() => setOverviewExpanded(prev => !prev)}>
									{isOverviewExpanded ? 'Свернуть' : 'Показать полностью'}
								</button>
							)}
						</div>
					)}
					<dl className={bem.element('info')}>
						{facts.map(([label, value]) => (
							<div key={label}><dt>{label}</dt><dd>{value}</dd></div>
						))}
					</dl>
					<div className={bem.element('links')}>
						{movie.id && <a href={`https://www.themoviedb.org/movie/${movie.id}`}
							target='_blank'
							rel='noreferrer'>TMDB <LuArrowUpRight /></a>}
						{movie.imdb_id && <a href={`https://www.imdb.com/title/${movie.imdb_id}/`}
							target='_blank'
							rel='noreferrer'>IMDb <LuArrowUpRight /></a>}
					</div>
				</div>
				<div className={bem.element('tracking')}>
					<LoadingOverlay active={userInfoIsLoading}
						spinner
						text='Загрузка…'>
						<div className={bem.element('controls', {guest: !user})}>
							<div className={bem.element('selection')}>
								<div className={bem.element('actions')}>
									<StatusButtonGroup
										statuses={['Не смотрел', 'Буду смотреть', 'Дропнул', 'Посмотрел']}
										className={bem.element('statuses')}
										userStatus={userStatus}
										onChangeStatus={changeStatus}
									/>
									<AddToCollectionButton mediaType='movie'
										objectId={movie.object_id}
										mediaName={title} />
								</div>
								{user && (
									<div className={bem.element('personal')}>
										<div className={bem.element('stars')}>
											<Rating
												initialRating={userRate}
												disabled={userStatus === 'Не смотрел'}
												onChange={score => {
													setUserRate(score);
													setMovieStatus({score});
												}}
												className={bem.element('rating')}
											/>
											<span>{userRate > 0 ? `${userRate} / 10` : 'Без оценки'}</span>
										</div>
										{userStatus === 'Посмотрел' && (
											<div className={bem.element('count')}>
												Просмотры
												<button type='button'
													disabled={userWatchCount <= 1}
													aria-label='Уменьшить количество просмотров'
													onClick={() => changeCount(userWatchCount - 1)}>−</button>
												<strong>{userWatchCount}</strong>
												<button type='button'
													aria-label='Увеличить количество просмотров'
													onClick={() => changeCount(userWatchCount + 1)}>+</button>
											</div>
										)}
									</div>
								)}
								{user && (
									<div className={bem.element('review')}>
										<TextField
											value={review}
											inputProps={{'aria-label': 'Мой отзыв о фильме'}}
											placeholder={userStatus === 'Не смотрел'
												? 'Выберите статус, чтобы написать отзыв'
												: 'Ваш отзыв о фильме…'}
											disabled={isSaving || userStatus === 'Не смотрел'}
											onChange={setReview}
										/>
									</div>
								)}
							</div>
							{user && (
								<section className={bem.element('reviews')}
									aria-label='Оценки и отзывы'>
									<CategoriesTab
										className={bem.element('tabs')}
										categories={['Друзья', 'Пользователи']}
										activeCategory={activeTab}
										onChangeCategory={setActivityTab}
									>
										{activity?.length
											? (
												<MovieReviews
													key={activeTab}
													items={activity}
													category={activeTab}
												/>
											)
											: (
												<p>{activeTab === 'Друзья'
													? 'Друзья пока не смотрели этот фильм.'
													: 'Пока нет отметок о просмотре.'}</p>
											)}
									</CategoriesTab>
								</section>
							)}
						</div>
					</LoadingOverlay>
				</div>
			</header>

			{(castPeople.length > 0 || directorsPeople.length > 0) && (
				<section className={bem.element('team')}>
					<div className={bem.element('heading')}>
						<h2>Команда фильма</h2>
						{castPeople.length > visibleCast.length && (
							<button type='button'
								onClick={() => dispatch(openModal(CastModal, {
									people: castPeople,
									mediaName: title,
									pageWidth: pageRef.current?.getBoundingClientRect().width,
								}))}>
								Все актёры ({castPeople.length})
							</button>
						)}
					</div>
					<div className={bem.element('people')}>
						{directorsPeople.map(person => <PersonCard key={`director-${person.id}`}
							person={person}
							subtitle='Режиссёр' />)}
						{visibleCast.map(person => <PersonCard key={person.id}
							person={person} />)}
					</div>
				</section>
			)}
			<LazyTrailersBlock className={bem.element('trailers')}
				endpoint={`/movies/movie/${movieId}/trailers/`} />
			<TmdbRecommendationsBlock
				className={bem.element('recommendations')}
				itemType='movie'
				title='Рекомендации TMDB'
				endpoint={`/movies/movie/${movieId}/tmdb_recommendations/`}
			/>
			<ItemCollectionsBlock className={bem.element('collections')}
				mediaType='movie'
				objectId={movie.object_id} />
			<SaveDock
				visible={!!user && (hasReviewChanges || isSaving)}
				isSaving={isSaving}
				error={saveError}
				onSave={saveReview}
			/>
		</div>
	);
}
