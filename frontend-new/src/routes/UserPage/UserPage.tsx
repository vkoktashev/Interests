import React, {useCallback, useEffect, useState} from 'react';
import type {ComponentProps} from 'react';
import {skipToken} from '@reduxjs/toolkit/query';
import {useParams} from 'react-router';
import {useQueryParams, StringParam} from "use-query-params";

import {getApiErrorStatus, isCancelledApiError} from 'application/api';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {showNotification} from 'reducers/notifications';
import RequestState from 'ui/RequestState/RequestState';

import GameBlock from './views/ItemsBlock/GameBlock';
import FriendBlock from '../../shared/FriendBlock';
import MovieBlock from './views/ItemsBlock/MovieBlock';
import CategoriesTab from '../../shared/CategoriesTab';
import ShowBlock from './views/ItemsBlock/ShowBlock';
import StatisticsBlock from './views/StatisticsBlock';
import PeopleBlock from './views/PeopleBlock';
import CollectionsBlock from './views/CollectionsBlock';
import LogsBlock from './views/LogsBlock';

import "./user-page.scss";
import UserHeader from './views/UserHeader';
import {EMPTY_LIST_QUERY, LIST_QUERY_PARAMS} from './views/ItemsBlock/listQuery';
import {profileApi, useFollowProfileMutation, useProfileListQuery, useUserProfileQuery} from './profileApi';
import type {TProfileListTab} from './profileApi';

const TABS = [
	{key: 'feed', label: 'Лента'},
	{key: 'games', label: 'Игры'},
	{key: 'movies', label: 'Фильмы'},
	{key: 'shows', label: 'Сериалы'},
	{key: 'collections', label: 'Подборки'},
	{key: 'people', label: 'Люди'},
	{key: 'stats', label: 'Статистика'},
	{key: 'friends', label: 'Друзья'},
];
const DEFAULT_TAB = 'feed';
const EMPTY_LIST_MESSAGES = {
	games: 'Игр пока нет',
	movies: 'Фильмов пока нет',
	shows: 'Сериалов пока нет',
	people: 'Отслеживаемых людей пока нет',
};
const LIST_TABS = Object.keys(EMPTY_LIST_MESSAGES) as TProfileListTab[];
const PRIVATE_PROFILE = 'Профиль скрыт настройками приватности';

const getTabKey = (value?: string | null) => TABS.find(tab => tab.key === value || tab.label === value)?.key;
function useProfileList(userId: number, tab: TProfileListTab, enabled: boolean) {
	return useProfileListQuery(enabled ? {userId, tab} : skipToken, {refetchOnMountOrArgChange: true});
}

function UserProfile({userId, viewerId}: {userId: number, viewerId?: number,}) {
	const bem = useBem('user-page');
	const dispatch = useDispatch();

	const [urlQuery, setUrlQuery] = useQueryParams({
		tab: StringParam,
		// Old profile links used a Cyrillic "с" in the parameter name and Russian tab labels as values.
		сategory: StringParam,
		...LIST_QUERY_PARAMS,
	});
	const activeTab = getTabKey(urlQuery.tab) || DEFAULT_TAB;
	const activeCategory = TABS.find(tab => tab.key === activeTab).label;

	useEffect(() => {
		if (urlQuery.сategory !== undefined) {
			const legacyTab = getTabKey(urlQuery.сategory);
			setUrlQuery({
				tab: legacyTab && legacyTab !== DEFAULT_TAB ? legacyTab : undefined,
				сategory: undefined,
			}, 'replaceIn');
		}
	}, [urlQuery.сategory]);

	const setActiveCategory = useCallback((label: string) => {
		const tabKey = getTabKey(label);
		if (tabKey === activeTab) {
			return;
		}
		setUrlQuery({
			tab: tabKey === DEFAULT_TAB ? undefined : tabKey,
			...EMPTY_LIST_QUERY,
		}, 'pushIn');
	}, [activeTab, setUrlQuery]);
	const [lastActivity, setLastActivity] = useState("");

	const {currentData: user, isFetching, error, refetch} = useUserProfileQuery(userId, {refetchOnMountOrArgChange: true});
	const [followProfile, {isLoading: isUpdatingFollow}] = useFollowProfileMutation();
	const isCurrentUser = viewerId !== undefined && user?.id === viewerId;
	const isAvailable = Boolean(user?.is_available) && user?.id === userId;
	const [requestedLists, setRequestedLists] = useState<TProfileListTab[]>([]);
	const [isFeedLoaded, setIsFeedLoaded] = useState(false);
	const activeListKey = LIST_TABS.find(tab => tab === activeTab);
	const shouldLoad = (tab: TProfileListTab) => isAvailable && (tab === activeListKey || requestedLists.includes(tab));
	const lists = {
		games: useProfileList(userId, 'games', shouldLoad('games')),
		movies: useProfileList(userId, 'movies', shouldLoad('movies')),
		shows: useProfileList(userId, 'shows', shouldLoad('shows')),
		people: useProfileList(userId, 'people', shouldLoad('people')),
	};
	const onFeedLoad = useCallback(() => setIsFeedLoaded(true), []);
	const isVisibleContentLoaded = activeListKey
		? Array.isArray(lists[activeListKey].currentData)
		: activeTab !== DEFAULT_TAB || isFeedLoaded;

	useEffect(() => {
		if (!isAvailable || requestedLists.length === LIST_TABS.length) {
			return;
		}
		if (isVisibleContentLoaded) {
			setRequestedLists(LIST_TABS);
		} else if (activeListKey && !requestedLists.includes(activeListKey)) {
			setRequestedLists([...requestedLists, activeListKey]);
		}
	}, [activeListKey, isAvailable, isVisibleContentLoaded, requestedLists]);

	const renderList = (key: TProfileListTab, render: (items: unknown[]) => React.ReactNode) => {
		const {currentData: items, isFetching: isListFetching, error: listError, refetch: refetchList} = lists[key];
		if (isListFetching && !items) {
			return <RequestState status='loading' />;
		}
		if (getApiErrorStatus(listError) === 403) {
			return <RequestState status='empty' message={PRIVATE_PROFILE} />;
		}
		if (listError || !Array.isArray(items)) {
			return <RequestState status='error' message='Не удалось загрузить список' onRetry={refetchList} />;
		}
		return items.length ? render(items) : <RequestState status='empty' message={EMPTY_LIST_MESSAGES[key]} />;
	};

	const toggleFollow = async () => {
		const result = await followProfile({userId, viewerId, isFollowing: !user?.is_followed});
		if (typeof result.data?.is_following === 'boolean') {
			dispatch(profileApi.util.updateQueryData('userProfile', userId, profile => {
				profile.is_followed = result.data.is_following;
			}));
		} else if (result.error && !isCancelledApiError(result.error)) {
			dispatch(showNotification('Не удалось изменить подписку', 'error'));
		}
	};

	useEffect(() => {
		if (user?.username) {
			document.title = "Профиль " + user.username;
		}

		if (user?.last_activity) {
			let date = new Date(user?.last_activity);
			let options = {
				year: date.getFullYear() === new Date().getFullYear()
					? undefined
					: "numeric",
				month: "long",
				day: "numeric",
				hour: "numeric",
				minute: "numeric",
			};
			setLastActivity(date.toLocaleString("ru-RU", options as any));
		} else setLastActivity("");
	}, [user]);

	if (isFetching && !user) {
		return <RequestState status='loading' />;
	}
	const errorStatus = getApiErrorStatus(error);
	if (errorStatus === 404) {
		return <RequestState status='empty' message='Профиль не найден' />;
	}
	if (errorStatus === 403) {
		return <RequestState status='empty' message={PRIVATE_PROFILE} />;
	}
	if (error || !user?.username) {
		return <RequestState status='error' message='Не удалось загрузить профиль' onRetry={refetch} />;
	}

	return (
		<div className={bem.block()}>
			<div className={bem.element('body')}>
				<UserHeader
					user={user}
					lastActivity={lastActivity}
					isCurrentUser={isCurrentUser}
					isFollowPending={isUpdatingFollow || isFetching}
					onToggleFollow={toggleFollow}
				/>

				<CategoriesTab
					className={bem.element('tabs')}
					categories={TABS.map(tab => tab.label)}
					activeCategory={activeCategory}
					onChangeCategory={setActiveCategory}
				>
					{!isAvailable ? <RequestState status='empty' message={PRIVATE_PROFILE} /> : (
						<>
							{activeTab === 'feed' && <LogsBlock userId={userId} onLoad={onFeedLoad} />}
							{activeTab === 'games' && renderList('games', games => <GameBlock games={games} />)}
							{activeTab === 'movies' && renderList('movies', movies => <MovieBlock movies={movies} />)}
							{activeTab === 'shows' && renderList('shows', shows => <ShowBlock shows={shows} />)}
							{activeTab === 'collections' && <CollectionsBlock userId={userId} isCurrentUser={isCurrentUser} />}
							{activeTab === 'people' && renderList('people', people => (
								<PeopleBlock people={people as ComponentProps<typeof PeopleBlock>['people']} showKnownFor={viewerId !== undefined} />
							))}
							{activeTab === 'stats' && <StatisticsBlock userId={userId} />}
							{activeTab === 'friends' && (
								<div>
									{user.followed_users?.length ? <FriendBlock users={user.followed_users} /> : (
										<RequestState status='empty' message='Подписок пока нет' />
									)}
									{isCurrentUser && (
										<>
											<h4 className={bem.element('friends-header')}>Активность друзей</h4>
										<LogsBlock userId={userId} showUsername />
										</>
									)}
								</div>
							)}
						</>
					)}
				</CategoriesTab>
			</div>
		</div>
	);
}

export default function UserPage() {
	const userId = Number(useParams().userId);
	const viewerId = useSelector(state => getUser(state)?.id);
	if (!Number.isSafeInteger(userId) || userId < 1) {
		return <RequestState status='empty' message='Профиль не найден' />;
	}
	return <UserProfile key={`${userId}:${viewerId ?? 'guest'}`} userId={userId} viewerId={viewerId} />;
}
