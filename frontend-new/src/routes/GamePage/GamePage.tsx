import {skipToken} from '@reduxjs/toolkit/query';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {FaPencilAlt, FaTwitch, FaYoutube} from 'react-icons/fa';
import {GiTigerHead} from 'react-icons/gi';
import {LuClock, LuGamepad2, LuStar} from 'react-icons/lu';
import {SiIgdb} from 'react-icons/si';
import {useParams} from 'react-router';

import {useMediaDetailQuery, useMediaUserInfoQuery, useGameTimeQuery, useGamePricesQuery} from 'api/mediaApi';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import useSavedValues from 'hooks/useSavedValues';
import useSerialUpdates from 'hooks/useSerialUpdates';
import useUnsavedChanges, {STATUS_RESET_MESSAGE} from 'hooks/useUnsavedChanges';
import {getUser} from 'reducers/auth';
import {openModal} from 'reducers/dialogs';
import {showNotification} from 'reducers/notifications';
import Loader from 'ui/Loader/Loader';
import LoadingOverlay from 'ui/LoadingOverlay/LoadingOverlay';
import RequestState from 'ui/RequestState/RequestState';
import {TextField} from 'ui/form';

import {IGamePricesResponse} from '../../interfaces/IGamePrice';
import LoginForm from '../../modals/LoginForm';
import AddToCollectionButton from '../../shared/AddToCollectionButton';
import GameStores from '../../shared/GameStores';
import InputNumber from '../../shared/InputNumber';
import ItemCollectionsBlock from '../../shared/ItemCollectionsBlock';
import MediaReviews from '../../shared/MediaDetails/MediaReviews';
import MediaGalleryBlock from '../../shared/MediaGalleryBlock';
import Rating from '../../shared/Rating';
import SaveDock from '../../shared/SaveDock';
import StatusBadge from '../../shared/StatusBadge';
import StatusButtonGroup from '../../shared/StatusButtonGroup';
import {getGameReleaseStatusBadge} from '../../shared/mediaStatus';
import {GAME_TYPE_LABELS} from '../SearchPage/views/searchTypes';
import './game-page.scss';
import GamePrices from './views/GamePrices';
import {metrics, TimeToBeat} from './views/TimeToBeat/TimeToBeat';

const HLTB_REFRESH_POLL_INTERVAL_MS = 3000;
const HLTB_REFRESH_MAX_POLLS = 20;
const IGDB_SYNC_NOTIFICATION_BY_STATUS: Record<string, string> = {
	temporarily_unavailable: 'Не удалось обновить данные игры из IGDB. Показываем сохранённую версию.',
	source_not_found: 'Игра больше не найдена в IGDB. Показываем сохранённые данные.',
};

export function GamePage() {
	const user = useSelector(getUser);
	const gameId = useParams().gameId;
	return <GamePageContent key={`${user?.id}:${gameId}`} />;
}

function GamePageContent() {
	const bem = useBem('game-page');
	const user = useSelector(getUser);
	const dispatch = useDispatch();
	const gameId = useParams().gameId;

	const [review, setReview] = useState('');
	const [spentTime, setSpentTime] = useState<number | string>('');
	const [userStatus, setUserStatus] = useState('Не играл');
	const [userRate, setUserRate] = useState(0);
	const [isOverviewExpanded, setOverviewExpanded] = useState(false);
	const [shouldLoadHltb, setShouldLoadHltb] = useState(false);
	const [hltbFetchGameId, setHltbFetchGameId] = useState<any>();
	const [hltbRefreshPolls, setHltbRefreshPolls] = useState(0);
	const [posterFailed, setPosterFailed] = useState(false);
	const lastExternalSyncNotificationKey = useRef<string | undefined>(undefined);

	const mediaTarget = gameId
		? {
			type: 'game',
			id: gameId
		} as const
		: skipToken;
	const {currentData: game, isLoading, refetch} = useMediaDetailQuery(mediaTarget);

	const isCurrentGameReleased = game?.slug === gameId && game?.is_released;
	const shouldFetchCurrentGameTime = isCurrentGameReleased && shouldLoadHltb && hltbFetchGameId === gameId;
	const {currentData: displayedGameTime, isFetching: isGameTimeLoading, isError: isGameTimeError, refetch: fetchGameTime} =
		useGameTimeQuery(gameId && shouldFetchCurrentGameTime ? gameId : skipToken, {refetchOnMountOrArgChange: true});
	const gameTimeHasMetrics = useMemo(() => hasTimeToBeatMetrics(displayedGameTime), [displayedGameTime]);
	const shouldShowGameTimeLoading = (
		(isGameTimeLoading && !gameTimeHasMetrics)
		|| Boolean(displayedGameTime?.refreshing && !gameTimeHasMetrics && !isGameTimeError && hltbRefreshPolls < HLTB_REFRESH_MAX_POLLS)
	);

	const {currentData: gamePricesResponse, isLoading: isPricesLoading} =
		useGamePricesQuery(gameId && game ? gameId : skipToken);
	const gamePrices = useMemo(
		() => ((gamePricesResponse as IGamePricesResponse)?.slug === gameId
			? (((gamePricesResponse as IGamePricesResponse)?.items) || [])
			: []),
		[gameId, gamePricesResponse],
	);

	const {
		currentData: userInfoResponse,
		isLoading: userInfoIsLoading,
		refetch: fetchUserInfo,
		error: userInfoError,
	} = useMediaUserInfoQuery(user ? mediaTarget : skipToken);
	const [isUserInfoReady, setUserInfoReady] = useState(false);
	const isMounted = useRef(true);
	useEffect(() => {
		isMounted.current = true;
		return () => {isMounted.current = false;};
	}, []);

	const [userInfo, setUserInfo] = useState<any>(null);
	const {savedValues: savedReview, markSaved: markReviewSaved} = useSavedValues({
		review: userInfo?.review || '',
		spentTime: Number(userInfo?.spent_time || 0)
	}, `${user?.id}:${gameId}`);
	const confirmedState = useRef({
		status: 'Не играл',
		score: 0
	});
	const {sendUpdate, pickFromSnapshot} = useSerialUpdates({
		type: 'game',
		id: gameId
	} as const, {
		onSettled: ({data}) => {
			if (data) {
				confirmedState.current = {
					status: data.status,
					score: data.score
				};
				markReviewSaved({
					review: data.review || '',
					spentTime: Number(data.spent_time || 0)
				});
			}
			setUserStatus(confirmedState.current.status);
			setUserRate(confirmedState.current.score);
		},
	});
	const [saveError, setSaveError] = useState('');
	const hasChanges = review !== savedReview.review || Number(spentTime || 0) !== savedReview.spentTime;
	useUnsavedChanges(hasChanges);
	useEffect(() => {
		if (!hasChanges) {setSaveError('');}
	}, [hasChanges]);
	const [isSaving, setSaving] = useState(false);

	const saveChanges = useCallback(async () => {
		if (isSaving || !isUserInfoReady) {return;}
		setSaving(true);
		setSaveError('');
		try {
			await sendUpdate({
				review,
				spent_time: spentTime,
			}, {notify: true});
			if (isMounted.current) {
				markReviewSaved({
					review,
					spentTime: Number(spentTime || 0)
				});
			}
		} catch {
			if (isMounted.current) {
				setSaveError('Не удалось сохранить отзыв и время прохождения. Повторите сохранение.');
			}
		} finally {
			if (isMounted.current) {setSaving(false);}
		}
	}, [sendUpdate, review, spentTime, markReviewSaved, isSaving, isUserInfoReady]);

	const friendsInfo = useMemo(() => userInfoResponse?.friends_info, [userInfoResponse]);
	const usersInfo = useMemo(() => userInfoResponse?.users_info, [userInfoResponse]);

	const setGameStatus = useCallback((payload) => {
		if (!isUserInfoReady) {return;}
		if (payload.status !== undefined) {setUserStatus(payload.status);}
		if (payload.score !== undefined) {setUserRate(payload.score);}
		sendUpdate(payload, {notify: true})
			.catch(() => {});
	}, [sendUpdate, isUserInfoReady]);

	useEffect(
		() => {
			lastExternalSyncNotificationKey.current = undefined;
			setClearUI();
		},

		[gameId]
	);

	useEffect(() => {
		if (game?.name) {
			document.title = game.name;
		}
	}, [game?.name]);

	useEffect(() => {
		const externalSyncStatus = game?.external_sync?.status;
		const message = IGDB_SYNC_NOTIFICATION_BY_STATUS[externalSyncStatus];
		if (!message || game?.slug !== gameId) {
			return;
		}

		const notificationKey = `${gameId}:${externalSyncStatus}`;
		if (lastExternalSyncNotificationKey.current === notificationKey) {
			return;
		}

		lastExternalSyncNotificationKey.current = notificationKey;
		dispatch(showNotification(message, 'warning', {timeOut: 6000}));
	}, [dispatch, game?.external_sync?.status, game?.slug, gameId]);

	useEffect(() => {
		setOverviewExpanded(false);
	}, [gameId]);

	useEffect(() => {
		setShouldLoadHltb(false);
		setHltbFetchGameId(undefined);
		setHltbRefreshPolls(0);
	}, [gameId]);


	useEffect(() => {
		if (!gameId || !isCurrentGameReleased) {
			return;
		}

		const timeoutId = window.setTimeout(() => {
			setHltbFetchGameId(gameId);
			setShouldLoadHltb(true);
		}, 400);

		return () => window.clearTimeout(timeoutId);
	}, [gameId, isCurrentGameReleased]);

	useEffect(() => {
		if (
			!displayedGameTime?.refreshing
			|| isGameTimeError
			|| isGameTimeLoading
			|| hltbRefreshPolls >= HLTB_REFRESH_MAX_POLLS
		) {
			return;
		}

		const timeoutId = window.setTimeout(() => {
			setHltbRefreshPolls(value => value + 1);
			fetchGameTime();
		}, HLTB_REFRESH_POLL_INTERVAL_MS);

		return () => window.clearTimeout(timeoutId);
	}, [displayedGameTime?.refreshing, fetchGameTime, gameId, hltbRefreshPolls, isGameTimeError, isGameTimeLoading]);

	useEffect(
		() => {
			if (!userInfoResponse || isUserInfoReady) {return;}
			const initialUserInfo = userInfoResponse.user_info;
			const snapshot = {
				status: initialUserInfo?.status || 'Не играл',
				score: initialUserInfo?.status ? initialUserInfo.score : 0,
				review: initialUserInfo?.review || '',
				spent_time: initialUserInfo?.spent_time ?? '',
			};
			confirmedState.current = {
				status: snapshot.status,
				score: snapshot.score
			};
			setUserInfo(initialUserInfo);
			const values = pickFromSnapshot(snapshot);
			if ('status' in values) {setUserStatus(values.status);}
			if ('score' in values) {setUserRate(values.score);}
			if ('review' in values) {setReview(values.review);}
			if ('spent_time' in values) {setSpentTime(values.spent_time);}
			setUserInfoReady(true);
		},
		[userInfoResponse, isUserInfoReady, pickFromSnapshot]
	);

	function setClearUI() {
		setReview('');
		setSpentTime('');
		setUserStatus('Не играл');
		setUserRate(0);
	}

	function hasTimeToBeatMetrics(hltbInfo) {
		return (
			Number(hltbInfo?.gameplay_main) > 0
			|| Number(hltbInfo?.gameplay_main_extra) > 0
			|| Number(hltbInfo?.gameplay_completionist) > 0
		);
	}

	const timeInfo = displayedGameTime || game?.hltb;
	const timeOptions = metrics.flatMap(([key, label]) => {
		const raw = typeof timeInfo === 'string' && key === 'gameplay_main' ? timeInfo : timeInfo?.[key];
		const text = String(raw)
			.replace(',', '.');
		const hours = Math.round((parseFloat(text) + (text.includes('½') ? 0.5 : 0)) * 10) / 10;
		if (!Number.isFinite(hours) || hours <= 0) {return [];}
		return [{
			label,
			value: hours
		}];
	});

	const mediaLinks = useMemo(() => {
		const gameName = (game?.name || '').trim();
		const gameSlug = (game?.slug || '').trim();
		const hltbId = game?.hltb_id || displayedGameTime?.hltb_id;
		if (!gameName) {
			return [];
		}

		const links = [
			{
				id: 'twitch',
				title: 'Twitch',
				href: gameSlug ? `https://www.twitch.tv/directory/category/${encodeURIComponent(gameSlug)}` : '',
				Icon: FaTwitch,
			},
			{
				id: 'youtube',
				title: 'YouTube',
				href: `https://www.youtube.com/results?search_query=${encodeURIComponent(gameName)}`,
				Icon: FaYoutube,
			},
			{
				id: 'igdb',
				title: 'IGDB',
				href: gameSlug ? `https://www.igdb.com/games/${encodeURIComponent(gameSlug)}` : '',
				Icon: SiIgdb,
			},
		];

		if (hltbId) {
			links.push({
				id: 'hltb',
				title: 'HowLongToBeat',
				href: `https://howlongtobeat.com/game/${encodeURIComponent(hltbId)}`,
				Icon: LuClock,
			});
		}

		if (game?.red_tigerino_playlist_url) {
			links.push({
				id: 'redTigerino',
				title: 'Прохождение ReD_TiGeRiNo',
				href: game.red_tigerino_playlist_url,
				Icon: GiTigerHead,
			});
		}

		return links.filter(item => Boolean(item.href));
	}, [
		displayedGameTime?.hltb_id,
		game?.hltb_id,
		game?.name,
		game?.slug,
		game?.red_tigerino_playlist_url,
	]);

	const canEditRedTigerinoPlaylist = useMemo(
		() => Boolean(user?.permissions?.includes('games.change_game')),
		[user?.permissions],
	);
	const adminEditUrl = useMemo(() => {
		if (!game?.id) {
			return '';
		}
		return `https://django-admin.your-interests.ru/admin/games/game/${game.id}/change/`;
	}, [game?.id]);
	const releaseDateText = game?.release_date_display || game?.release_date;
	const gameTypeLabel = game?.game_type != null ? GAME_TYPE_LABELS[game.game_type] : undefined;
	const releaseStatusBadge = getGameReleaseStatusBadge(game?.game_status);

	const overviewPlainText = useMemo(
		() => String(game?.overview || '')
			.replace(/<[^>]*>/g, ' ')
			.replace(/\s+/g, ' ')
			.trim(),
		[game?.overview]
	);
	const overviewRef = useRef<HTMLParagraphElement>(null);
	const [hasOverflow, setHasOverflow] = useState(false);

	useEffect(() => {
		const paragraph = overviewRef.current;
		if (!paragraph || isOverviewExpanded) {
			return;
		}
		const measure = () => setHasOverflow(paragraph.scrollHeight > paragraph.clientHeight + 1);
		const observer = new ResizeObserver(measure);
		observer.observe(paragraph);
		return () => observer.disconnect();
	}, [overviewPlainText, isOverviewExpanded]);

	if (!game) {
		return isLoading
			? <Loader />
			: <RequestState status='error'
				message='Не удалось загрузить игру'
				onRetry={refetch} />;
	}

	const background = game.background || game.poster;
	const age = String(game.pegi_rating || '')
		.trim();
	const disabled = !isUserInfoReady || userStatus === 'Не играл';
	const facts = [
		['Разработчики', game.developers],
		['Издатели', game.publishers],
		['Жанры', game.genres],
		['Платформы', game.platforms],
	].filter(([, value]) => value);

	function changeStatus(status: string) {
		if (!user) {
			dispatch(openModal(LoginForm));
			return;
		}
		if (!isUserInfoReady || status === userStatus) {return;}
		if (status === 'Не играл' && hasChanges) {
			if (!window.confirm(STATUS_RESET_MESSAGE)) {return;}
			setReview(savedReview.review);
			setSpentTime(savedReview.spentTime);
		}
		setGameStatus({status});
	}

	return (
		<div className={bem.block()}>
			{background && <div className={bem.element('ambient')}
				style={{backgroundImage: `url("${background}")`}} />}
			<header className={bem.element('intro')}>
				{game.background && <div className={bem.element('backdrop')}
					style={{backgroundImage: `url("${game.background}")`}} />}
				<div className={bem.element('poster')}>
					{game.poster && !posterFailed
						? <img src={game.poster}
							alt=''
							onError={() => setPosterFailed(true)} />
						: <LuGamepad2 aria-hidden />}
				</div>
				<div className={bem.element('identity')}>
					<div className={bem.element('heading')}>
						<h1>{game.name}</h1>
						{canEditRedTigerinoPlaylist && adminEditUrl && (
							<a href={adminEditUrl}
								target='_blank'
								rel='noreferrer'
								aria-label='Редактировать игру'
								title='Редактировать игру'>
								<FaPencilAlt />
							</a>
						)}
					</div>
					<div className={bem.element('facts')}>
						{game.metacritic > 0 && (
							<span className={bem.element('score')}><LuStar aria-hidden /><strong>{game.metacritic}</strong> Metascore</span>
						)}
						{releaseDateText && <span>{releaseDateText}</span>}
						{age && <span className={bem.element('age')}>PEGI {/^\d+$/.test(age) ? age + '+' : age}</span>}
						{gameTypeLabel && <span>{gameTypeLabel}</span>}
						{releaseStatusBadge && <StatusBadge label={releaseStatusBadge.label}
							tone={releaseStatusBadge.tone} />}
					</div>
				</div>
				<div className={bem.element('details')}>
					{overviewPlainText && (
						<div className={bem.element('overview')}>
							<p
								ref={overviewRef}
								className={bem.element('summary', {collapsed: !isOverviewExpanded})}
							>
								{overviewPlainText}
							</p>
							{(hasOverflow || isOverviewExpanded) && (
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
					<TimeToBeat hltbInfo={displayedGameTime}
						isLoading={shouldShowGameTimeLoading}
						className={bem.element('time')} />
					<div className={bem.element('resources')}>
						{!!game.stores?.length && <GameStores stores={game.stores} />}
						<GamePrices prices={gamePrices}
							isLoading={isPricesLoading} />
					</div>
					<div className={bem.element('links')}>
						{mediaLinks.map(({id, title, href, Icon}) => (
							<a key={id}
								href={href}
								target='_blank'
								rel='noreferrer'>
								<Icon aria-hidden />{title}
							</a>
						))}
					</div>
				</div>
				<div className={bem.element('tracking')}>
					{userInfoError && !isUserInfoReady && (
						<div role='alert'>
							Не удалось загрузить ваши данные.{' '}
							<button type='button'
								onClick={() => fetchUserInfo()}>Повторить</button>
						</div>
					)}
					<LoadingOverlay active={userInfoIsLoading && !isUserInfoReady}
						spinner
						text='Загрузка…'>
						<div className={bem.element('controls', {guest: !user})}>
							<div className={bem.element('selection')}>
								<div className={bem.element('actions')}>
									<StatusButtonGroup
										statuses={['Не играл', 'Буду играть', 'Играю', 'Дропнул', 'Прошел']}
										className={bem.element('statuses')}
										userStatus={userStatus}
										disabled={!!user && !isUserInfoReady}
										onChangeStatus={changeStatus}
									/>
									<AddToCollectionButton mediaType='game'
										objectId={game.id}
										mediaName={game.name} />
								</div>
								{user && (
									<>
										<div className={bem.element('personal')}>
											<div className={bem.element('stars')}>
												<Rating
													initialRating={userRate}
													disabled={disabled}
													onChange={score => setGameStatus({score})}
													className={bem.element('rating')}
												/>
												<span>{userRate > 0 ? `${userRate} / 10` : 'Без оценки'}</span>
											</div>
											<div className={bem.element('played')}>
												<label htmlFor='game-hours'><LuClock aria-hidden />В игре</label>
												<InputNumber
													value={spentTime}
													disabled={isSaving || disabled}
													min={0}
													max={100000}
													onChange={setSpentTime}
													id='game-hours'
													placeholder='0'
													unit='ч'
													options={timeOptions}
													optionsLabel='Выбрать время прохождения'
												/>
											</div>
										</div>
										<div className={bem.element('review')}>
											<TextField
												value={review}
												inputProps={{'aria-label': 'Мой отзыв об игре'}}
												placeholder={userStatus === 'Не играл'
													? 'Выберите статус, чтобы написать отзыв'
													: 'Ваш отзыв об игре…'}
												disabled={isSaving || disabled}
												onChange={setReview}
											/>
										</div>
									</>
								)}
							</div>
							{user && (
								<section className={bem.element('reviews')}
									aria-label='Оценки и отзывы'>
									<MediaReviews game
										friends={friendsInfo}
										users={usersInfo} />
								</section>
							)}
						</div>
					</LoadingOverlay>
				</div>
			</header>
			<MediaGalleryBlock
				className={bem.element('gallery')}
				trailers={game.trailers}
				screenshots={game.screenshots}
				isCollapsedByDefault
			/>
			<ItemCollectionsBlock className={bem.element('collections')}
				mediaType='game'
				objectId={game.id} />
			<SaveDock
				visible={!!user && (hasChanges || isSaving)}
				isSaving={isSaving}
				disabled={!isUserInfoReady}
				error={saveError}
				onSave={saveChanges}
			/>
		</div>
	);
}
