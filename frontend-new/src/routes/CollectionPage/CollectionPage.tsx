import type {ICollectionDetail, ICollectionItem, ICollectionItems} from 'api/collectionsApi';
import {getApiErrorMessage} from 'application/api';
import {skipToken} from '@reduxjs/toolkit/query';
import {collectionsApi, useCollectionQuery, useCloneCollectionMutation, useSubscribeCollectionMutation, useDeleteCollectionMutation} from 'api/collectionsApi';
import React, {useCallback, useState} from 'react';
import {Link, useNavigate, useParams, useSearchParams} from 'react-router';
import {Button} from 'ui/form';
import {Block, Lines, Skeleton} from 'ui/Skeleton/Skeleton';
import {LuArrowLeft, LuGlobe, LuLockKeyhole, LuSearch} from 'react-icons/lu';
import {getCollectionSummary} from 'shared/CollectionCard/CollectionCard';
import RequestState from 'ui/RequestState/RequestState';
import {getRouteHref, useGoToRoute} from 'routing/navigation';
import {showNotification} from 'reducers/notifications';
import {getUser} from 'reducers/auth';
import {useBem, useDispatch, useSelector} from 'application/hooks';

import {getDefaultAvatarUrl} from '../../shared/avatar';
import MediaTile from '../../shared/MediaTile/MediaTile';
import {formatEpisodeProgress, formatTileDetail, formatTileScore} from '../../shared/mediaProgress';
import {getGameReleaseStatusBadge} from '../../shared/mediaStatus';
import {
	ROUTE_COLLECTION,
	ROUTE_COLLECTION_EDIT,
	ROUTE_GAME,
	ROUTE_MOVIE,
	ROUTE_ROOT,
	ROUTE_SHOW,
	ROUTE_USER,
} from 'routing/paths';
import './collection-page.scss';

const GROUPS = [
	{key: 'games', title: 'Игры'},
	{key: 'movies', title: 'Фильмы'},
	{key: 'shows', title: 'Сериалы'},
] as const;

function mixItems(items: ICollectionItems) {
	const mixedItems: ICollectionItem[] = [];
	const groups = [items.games, items.movies, items.shows];
	const maxGroupLength = Math.max(...groups.map(group => group.length));

	for (let index = 0; index < maxGroupLength; index += 1) {
		groups.forEach(group => {
			if (group[index]) {
				mixedItems.push(group[index]);
			}
		});
	}

	return mixedItems;
}

function getItemRoute(item: ICollectionItem) {
	if (item.type === 'game') {
		return {route: ROUTE_GAME, params: {gameId: item.id}};
	}
	if (item.type === 'movie') {
		return {route: ROUTE_MOVIE, params: {movieId: item.id}};
	}
	return {route: ROUTE_SHOW, params: {showId: item.id}};
}

function CollectionItemTile({item}: {item: ICollectionItem}) {
	const itemRoute = getItemRoute(item);
	const progress = item.watched_episodes_count == null
		? undefined
		: formatEpisodeProgress(item.watched_episodes_count, item.episodes_count);
	const detail = formatTileDetail(progress, item.spent_time)
		?? (item.episodes_count > 0 ? `Серий ${item.episodes_count}` : undefined);

	return (
		<MediaTile
			title={item.name}
			poster={item.cover_url}
			to={getRouteHref(itemRoute.route, itemRoute.params)}
			score={formatTileScore(item.score)}
			status={item.user_status}
			detail={detail}
			releaseStatus={item.type === 'game' ? getGameReleaseStatusBadge(item.game_status) : null}
			comment={item.caption}
		/>
	);
}

function CollectionContents({collection}: {collection: ICollectionDetail}) {
	const bem = useBem('collection-page');
	const [query, setQuery] = useState('');
	const search = query.trim().toLocaleLowerCase('ru-RU');
	const allItems = collection.ordered_items ?? mixItems(collection.items);
	const matches = (item: ICollectionItem) => (item.name || '').toLocaleLowerCase('ru-RU').includes(search);
	const visible = search ? allItems.filter(matches) : allItems;

	if (!allItems.length) {
		return <RequestState status='empty' message='В подборке пока нет контента' />;
	}

	const renderItems = (items: ICollectionItem[]) => (
		<ul className={bem.element('items')}>
			{items.map(item => <CollectionItemTile item={item} key={`${item.type}-${item.id}`} />)}
		</ul>
	);

	return (
		<section>
			<div className={bem.element('toolbar')}>
				<h2 className={bem.element('section-title')}>
					В подборке
					<span className={bem.element('count')} aria-live='polite'>
						{search ? `${visible.length} из ${allItems.length}` : allItems.length}
					</span>
				</h2>
				<label className={bem.element('search')}>
					<LuSearch aria-hidden='true' />
					<input
						type='search'
						aria-label='Поиск в подборке'
						placeholder='Поиск по названию'
						value={query}
						onChange={event => setQuery(event.target.value)}
					/>
				</label>
			</div>
			{!visible.length ? (
				<RequestState status='empty' message='По вашему запросу ничего не найдено' />
			) : collection.display_mode === 'mixed' ? renderItems(visible) : (
				<div className={bem.element('groups')}>
					{GROUPS.map(group => {
						const items = collection.items[group.key].filter(matches);
						return items.length > 0 && (
							<section key={group.key}>
								<h3 className={bem.element('group-title')}>
									{group.title}
									<span className={bem.element('count')}>{items.length}</span>
								</h3>
								{renderItems(items)}
							</section>
						);
					})}
				</div>
			)}
		</section>
	);
}

function CollectionPage() {
	const bem = useBem('collection-page');
	const navigate = useNavigate();
	const dispatch = useDispatch();
	const goToRoute = useGoToRoute();
	const currentUser = useSelector(getUser);
	const {collectionId} = useParams();
	const [searchParams] = useSearchParams();
	const progressUserId = searchParams.get('progressUserId');
	const [isDeleting, setDeleting] = useState(false);
	const [isSubscribing, setSubscribing] = useState(false);
	const [isCloning, setCloning] = useState(false);
	const effectiveProgressUserId = progressUserId || currentUser?.id;
	const {currentData: collection, isFetching: isLoading, isError, refetch} = useCollectionQuery(
		collectionId ? {id: collectionId, progressUserId: effectiveProgressUserId} : skipToken,
	);
	const [cloneCollectionRequest] = useCloneCollectionMutation();
	const [subscribeCollection] = useSubscribeCollectionMutation();
	const [deleteCollectionRequest] = useDeleteCollectionMutation();
	const isOwner = !!currentUser?.id && collection?.author?.id === currentUser.id;
	const isSubscribed = Boolean(collection?.is_subscribed);
	const cloneCollection = useCallback(async () => {
		if (!collection || !currentUser?.id || isOwner || isCloning) {
			return;
		}

		setCloning(true);
		try {
			const clonedCollection = await cloneCollectionRequest(collection.id).unwrap();
			if (!clonedCollection?.id) {
				throw new Error('Cloned collection id is missing');
			}
			dispatch(showNotification('Копия подборки создана', 'success'));
			goToRoute(ROUTE_COLLECTION, {collectionId: clonedCollection.id});
		} catch (requestError) {

			dispatch(showNotification(
				getApiErrorMessage(requestError, 'error', 'detail')
					|| 'Не удалось создать копию подборки',
				'error',
			));
		} finally {
			setCloning(false);
		}
	}, [collection, currentUser?.id, dispatch, goToRoute, cloneCollectionRequest, isCloning, isOwner]);
	const toggleSubscription = useCallback(async () => {
		if (!collection || !currentUser?.id || isOwner || isSubscribing) {
			return;
		}

		setSubscribing(true);
		try {
			const {subscribed} = await subscribeCollection({id: collection.id, subscribe: !isSubscribed}).unwrap();
			dispatch(collectionsApi.util.updateQueryData('collection', {id: collectionId, progressUserId: effectiveProgressUserId}, current => {
				current.is_subscribed = subscribed;
			}));
			dispatch(showNotification(
				isSubscribed
					? 'Вы отписались от подборки'
					: 'Подборка добавлена в ваши подписки',
				'success',
			));
		} catch (requestError) {

			dispatch(showNotification(
				getApiErrorMessage(requestError, 'error', 'detail')
					|| (isSubscribed
						? 'Не удалось отписаться от подборки'
						: 'Не удалось подписаться на подборку'),
				'error',
			));
		} finally {
			setSubscribing(false);
		}
	}, [collection, collectionId, currentUser?.id, dispatch, effectiveProgressUserId, isOwner, isSubscribed, isSubscribing, subscribeCollection]);
	const deleteCollection = useCallback(async () => {
		if (!collection || !isOwner || isDeleting) {
			return;
		}

		if (!window.confirm(`Удалить подборку «${collection.title}»? Это действие нельзя отменить.`)) {
			return;
		}

		setDeleting(true);
		try {
			await deleteCollectionRequest(collection.id).unwrap();
			dispatch(showNotification('Подборка удалена', 'success'));
			goToRoute(ROUTE_USER, {
				userId: currentUser.id,
				tab: 'collections',
			}, false, true);
		} catch (requestError) {

			dispatch(showNotification(
				getApiErrorMessage(requestError, 'error', 'detail')
					|| 'Не удалось удалить подборку',
				'error',
			));
			setDeleting(false);
		}
	}, [collection, currentUser?.id, dispatch, goToRoute, deleteCollectionRequest, isDeleting, isOwner]);

	const backButton = (
		<button
			type='button'
			className={bem.element('back')}
			onClick={() => {
				if (window.history.length > 1) {
					navigate(-1);
				} else {
					goToRoute(ROUTE_ROOT);
				}
			}}
		>
			<LuArrowLeft aria-hidden='true' /> Назад
		</button>
	);

	if (isLoading && !collection) {
		return (
			<Skeleton className={bem.block()} label='Загрузка подборки'>
				{backButton}
				<div className={bem.element('header')}>
					<div>
						<Lines count={1} />
						<Block width='80%' height={38} />
						<Lines count={2} />
					</div>
				</div>
				<div className={bem.element('items')}>
					{Array.from({length: 10}, (_, index) => (
						<div key={index}>
							<Block ratio='2 / 3' />
							<Lines count={2} />
						</div>
					))}
				</div>
			</Skeleton>
		);
	}

	if (isError || !collection) {
		return (
			<div className={bem.block()}>
				{backButton}
				<RequestState status='error' message='Не удалось загрузить подборку' onRetry={refetch} />
			</div>
		);
	}

	const {author, description, privacy, progress, title} = collection;
	const editorial = author.is_system || author.id === null;
	const canEdit = isOwner || (editorial && currentUser?.can_manage_system_collections);
	const isPrivate = privacy === 'private';
	const VisibilityIcon = isPrivate ? LuLockKeyhole : LuGlobe;
	const complete = !!progress?.total && progress.completed === progress.total;

	return (
		<div className={bem.block()}>
			{backButton}
			<header className={bem.element('header')}>
				<div className={bem.element('heading')}>
					<div className={bem.element('meta')}>
						{editorial ? <span>Подборка редакции</span> : (
							<Link className={bem.element('author')} to={getRouteHref(ROUTE_USER, {userId: author.id})}>
								<img src={getDefaultAvatarUrl(author.username, author.gender)} alt='' />
								{author.username}
							</Link>
						)}
						<span><VisibilityIcon aria-hidden='true' />{isPrivate ? 'Приватная' : 'Публичная'}</span>
					</div>
					<h1 className={bem.element('title')}>{title}</h1>
					<p className={bem.element('summary')}>
						{getCollectionSummary(collection.counts)}
						{collection.display_mode === 'mixed' ? ' · Общий список' : ' · По категориям'}
					</p>
					{description?.trim() && <p className={bem.element('description')}>{description}</p>}
				</div>
				{!!currentUser?.id && (
					<div className={bem.element('actions')}>
						{canEdit && (
							<Button
								color='secondary'
								toRoute={ROUTE_COLLECTION_EDIT}
								toRouteParams={{
									collectionId: collection.id,
									progressUserId: effectiveProgressUserId,
								}}
								showQueryParams
							>
								Редактировать
							</Button>
						)}
						{isOwner ? (
							<Button
								type='button'
								color='danger'
								outline
								disabled={isDeleting}
								onClick={deleteCollection}
							>
								{isDeleting ? 'Удаляем...' : 'Удалить'}
							</Button>
						) : (
							<>
								<Button
									type='button'
									color='secondary'
									disabled={isCloning || isSubscribing}
									onClick={cloneCollection}
								>
									{isCloning ? 'Копируем…' : 'Создать копию'}
								</Button>
								<Button
									type='button'
									color={isSubscribed ? 'secondary' : 'primary'}
									disabled={isSubscribing || isCloning}
									onClick={toggleSubscription}
								>
									{isSubscribing
										? (isSubscribed ? 'Отписываем...' : 'Подписываем...')
										: (isSubscribed ? 'Отписаться' : 'Подписаться')}
								</Button>
							</>
						)}
					</div>
				)}
				{!!progress?.total && progress.percent !== null && (
					<div className={bem.element('progress', {complete})}>
						<span>Прогресс</span>
						<span>{progress.completed} из {progress.total}</span>
						<strong>{progress.percent}%</strong>
						<div className={bem.element('track')}>
							<div style={{width: progress.percent + '%'}} />
						</div>
					</div>
				)}
			</header>
			<CollectionContents key={collection.id} collection={collection} />
		</div>
	);
}

export default CollectionPage;
