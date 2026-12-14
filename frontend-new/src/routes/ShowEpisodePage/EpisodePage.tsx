import RequestState from 'ui/RequestState/RequestState';
import {skipToken} from '@reduxjs/toolkit/query';
import {useMediaDetailQuery, useMediaUserInfoQuery} from 'api/mediaApi';
import useSavedValues from 'hooks/useSavedValues';
import useUnsavedChanges from 'hooks/useUnsavedChanges';
import useSerialUpdates, {mergeEpisodesPayload} from 'hooks/useSerialUpdates';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import LoadingOverlay from 'ui/LoadingOverlay/LoadingOverlay';
import Loader from 'ui/Loader/Loader';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {useParams} from 'react-router';
import {Link} from 'ui/Link';
import {openModal} from 'reducers/dialogs';

import Rating from '../../shared/Rating';
import FriendsActivity from '../../shared/FriendsActivity';
import CategoriesTab from '../../shared/CategoriesTab';
import {LuCalendarDays, LuChevronRight, LuClock, LuStar} from 'react-icons/lu';
import LazyTrailersBlock from '../../shared/LazyTrailersBlock';
import {ROUTE_SHOW, ROUTE_SHOW_SEASON} from 'routing/paths';
import LoginForm from '../../modals/LoginForm';
import {Button, TextField} from 'ui/form';
import SaveDock from '../../shared/SaveDock';
import './episode-page.scss';

const episodeFields = ({episodes: [episode]}) => {
	const fields = {...episode};
	delete fields.tmdb_id;
	return fields;
};

function EpisodePage() {
	const bem = useBem('episode-page');
	const dispatch = useDispatch();
	const user = useSelector(getUser);

	const {showId, showSeasonId, showEpisodeId} = useParams();
	const [review, setReview] = useState("");
	const [userRate, setUserRate] = useState(-1);
	const [activityTab, setActivityTab] = useState<string | null>(null);
	const [failedImages, setFailedImages] = useState<string[]>([]);
	const [isOverviewExpanded, setOverviewExpanded] = useState(false);

	const mediaTarget = showId && showSeasonId && showEpisodeId ? {type: 'show', id: showId, season: showSeasonId, episode: showEpisodeId} as const : skipToken;
	const {currentData: showEpisode, isLoading, refetch} = useMediaDetailQuery(mediaTarget);

	const {currentData: userInfoResponse, isLoading: userInfoIsLoading} = useMediaUserInfoQuery(user ? mediaTarget : skipToken);

	const userInfo = useMemo(() => userInfoResponse?.user_info, [userInfoResponse]);
	const confirmedRate = useRef(-1);
	const sentRate = useRef<number | undefined>(undefined);
	const {sendUpdate, pickFromSnapshot} = useSerialUpdates({type: 'show', id: showId}, {
		action: 'episodes',
		key: `/shows/show/${showId}/season/${showSeasonId}/episode/${showEpisodeId}`,
		merge: mergeEpisodesPayload,
		toFields: episodeFields,
		// The episodes endpoint returns no body, so a successful burst confirms what was sent
		onSettled: ({failed}) => {
			if (!failed && sentRate.current !== undefined) confirmedRate.current = sentRate.current;
			sentRate.current = undefined;
			setUserRate(confirmedRate.current);
		},
	});
	const {savedValues: savedReview, markSaved: markReviewSaved} = useSavedValues({review: userInfo?.review || ''}, `${user?.id}:${showId}:${showSeasonId}:${showEpisodeId}`);
	const hasChanges = review !== savedReview.review;
	useUnsavedChanges(hasChanges);
	useEffect(() => {
		if (!hasChanges) setSaveError('');
	}, [hasChanges]);
	const [isSaving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState('');

	const saveChanges = useCallback(async () => {
		setSaving(true);
		setSaveError('');
		try {
			await sendUpdate({episodes: [{tmdb_id: showEpisode?.id, review}]}, {notify: true});
			markReviewSaved({review});
		} catch {
			setSaveError('Не удалось сохранить отзыв. Повторите сохранение.');
		} finally {
			setSaving(false);
		}
	}, [sendUpdate, showEpisode?.id, review, markReviewSaved]);

	const friendsInfo = useMemo(() => userInfoResponse?.friends_info, [userInfoResponse]);
	const usersInfo = useMemo(() => userInfoResponse?.users_info, [userInfoResponse]);
	const userWatchedShow = useMemo(() => userInfoResponse?.user_watched_show, [userInfoResponse]);

	const setEpisodeScore = useCallback((score) => {
		sentRate.current = score;
		sendUpdate({episodes: [{tmdb_id: showEpisode?.id, score}]}, {notify: true}).catch(() => {});
	}, [sendUpdate, showEpisode?.id]);

	useEffect(() => {
		setReview("");
		setUserRate(-1);
		sentRate.current = undefined;
	}, [showId, showSeasonId, showEpisodeId]);

	useEffect(() => {
		if (showEpisode?.show?.tmdb_name && showEpisode?.name) {
			document.title = `${showEpisode.show.tmdb_name} - ${showEpisode.name}`;
		}
	}, [showEpisode?.name, showEpisode?.show?.tmdb_name]);

	useEffect(() => {
		setOverviewExpanded(false);
		setActivityTab(null);
		setFailedImages([]);
	}, [showId, showSeasonId, showEpisodeId]);

	useEffect(() => {
		confirmedRate.current = userInfo?.score > -1 ? userInfo.score : -1;
		const values = pickFromSnapshot({score: confirmedRate.current});
		if ('score' in values) setUserRate(values.score);
	}, [userInfo?.score, pickFromSnapshot]);

	useEffect(() => {
		const values = pickFromSnapshot({review: userInfo?.review || ''});
		if ('review' in values) setReview(values.review);
	}, [userInfo?.review, pickFromSnapshot]);

	const overviewPlainText = useMemo(
		() => String(showEpisode?.overview || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
		[showEpisode?.overview]
	);
	const canCollapseOverview = overviewPlainText.length > 520;

	if (!showEpisode) {
		return isLoading ? <Loader /> : <RequestState status='error' message='Не удалось загрузить эпизод' onRetry={refetch} />;
	}

	const {show, name, air_date, runtime, score, directors, cast, still_path} = showEpisode;
	const seasonNumber = showEpisode.season_number ?? showSeasonId;
	const episodeNumber = showEpisode.episode_number ?? showEpisodeId;
	const image = [still_path, show?.tmdb_backdrop_path].find(src => src && !failedImages.includes(src));
	const activeTab = activityTab ?? (friendsInfo?.length || !usersInfo?.length ? 'Друзья' : 'Пользователи');
	const activity = activeTab === 'Друзья' ? friendsInfo : usersInfo;

	return (
		<div className={bem.block()}>
			<nav className={bem.element('path')} aria-label='Навигация по сериалу'>
				<Link toRoute={ROUTE_SHOW} toRouteParams={{showId}}>
					{show?.tmdb_name || show?.tmdb_original_name || 'Сериал'}
					{show?.tmdb_name && show.tmdb_original_name && show.tmdb_original_name !== show.tmdb_name && (
						<span className={bem.element('original')}>{show.tmdb_original_name}</span>
					)}
				</Link>
				<span className={bem.element('position')}>
					<LuChevronRight aria-hidden />
					<Link toRoute={ROUTE_SHOW_SEASON} toRouteParams={{showId, showSeasonId}}>
						{Number(seasonNumber) === 0 ? 'Спецвыпуски' : `Сезон ${seasonNumber}`}
					</Link>
					<LuChevronRight aria-hidden />
					<span aria-current='page'>Серия {episodeNumber}</span>
				</span>
			</nav>

			<header className={bem.element('intro', {plain: !image})}>
				{image && (
					<img
						className={bem.element('still')}
						src={image}
						alt=''
						onError={() => setFailedImages(prev => [...prev, image])}
					/>
				)}
				<div className={bem.element('details')}>
					<h1>{name || `Серия ${episodeNumber}`}</h1>
					{(score > 0 || air_date || runtime > 0) && (
						<div className={bem.element('facts')}>
							{score > 0 && (
								<span className={bem.element('score')}>
									<LuStar aria-hidden />
									<strong>{(score / 10).toFixed(1).replace('.', ',')}</strong> TMDB
								</span>
							)}
							{air_date && <span><LuCalendarDays aria-hidden />{air_date}</span>}
							{runtime > 0 && <span><LuClock aria-hidden />{runtime} мин</span>}
						</div>
					)}
					{overviewPlainText && (
						<div className={bem.element('overview')}>
							<p>{canCollapseOverview && !isOverviewExpanded
								? overviewPlainText.slice(0, 480).replace(/\s+\S*$/, '') + '…'
								: overviewPlainText}</p>
							{canCollapseOverview && (
								<button type='button' aria-expanded={isOverviewExpanded} onClick={() => setOverviewExpanded(prev => !prev)}>
									{isOverviewExpanded ? 'Свернуть' : 'Показать полностью'}
								</button>
							)}
						</div>
					)}
					{(directors || cast) && (
						<dl className={bem.element('credits')}>
							{directors && <><dt>{directors.includes(',') ? 'Режиссёры' : 'Режиссёр'}</dt><dd>{directors}</dd></>}
							{cast && <><dt>В ролях</dt><dd>{cast}</dd></>}
						</dl>
					)}
				</div>
			</header>

			{user ? (
				<LoadingOverlay active={userInfoIsLoading} spinner text='Загрузка…'>
					<div className={bem.element('reviews')}>
						<section>
							<h2>Моя оценка и отзыв</h2>
							{userWatchedShow ? (
								<>
									<div className={bem.element('rating-row')}>
										<Rating
											withEye
											initialRating={userRate}
											onChange={value => {
												setUserRate(value);
												setEpisodeScore(value);
											}}
											className={bem.element('rating')}
										/>
										<span aria-live='polite'>
											{userRate > 0 ? `${userRate} / 10` : userRate === 0 ? 'Просмотрено' : 'Не просмотрено'}
										</span>
									</div>
									<TextField
										value={review}
										inputProps={{'aria-label': 'Мой отзыв о серии'}}
										placeholder='Что вам запомнилось в этой серии?'
										disabled={isSaving}
										onChange={setReview}
									/>
								</>
							) : !userInfoIsLoading && (
								<p className={bem.element('hint')}>
									Чтобы оценить серию и оставить отзыв, выберите статус на{' '}
									<Link toRoute={ROUTE_SHOW} toRouteParams={{showId}}>странице сериала</Link>.
								</p>
							)}
						</section>
						<section>
							<h2>Оценки и отзывы</h2>
							<CategoriesTab
								className={bem.element('tabs')}
								categories={['Друзья', 'Пользователи']}
								activeCategory={activeTab}
								onChangeCategory={setActivityTab}
							>
								{activity?.length ? <FriendsActivity info={activity} isEpisode /> : (
									<p className={bem.element('hint')}>
										{activeTab === 'Друзья' ? 'Друзья пока не отметили эту серию.' : 'Пока нет отметок о просмотре.'}
									</p>
								)}
							</CategoriesTab>
						</section>
					</div>
				</LoadingOverlay>
			) : (
				<div className={bem.element('login')}>
					<p>Войдите, чтобы отметить просмотр, оценить серию и оставить отзыв.</p>
					<Button onClick={() => dispatch(openModal(LoginForm))}>Войти</Button>
				</div>
			)}

			<LazyTrailersBlock
				className={bem.element('trailers')}
				endpoint={`/shows/show/${showId}/season/${showSeasonId}/episode/${showEpisodeId}/trailers/`}
			/>
			<SaveDock
				visible={!!user && !!userWatchedShow && (hasChanges || isSaving)}
				isSaving={isSaving}
				error={saveError}
				onSave={saveChanges}
			/>
		</div>
	);
}

export default EpisodePage;
