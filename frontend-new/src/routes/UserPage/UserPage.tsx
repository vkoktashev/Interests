import React, {useCallback, useEffect, useMemo, useState} from 'react';
import axios from 'axios';
import {useParams} from 'react-router';
import {useQueryParams, StringParam} from "use-query-params";

import {useBem, useComponents, useFetch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import RequestState from 'ui/RequestState/RequestState';

import GameBlock from './views/ItemsBlock/GameBlock';
import FriendBlock from '../../shared/FriendBlock';
import MovieBlock from './views/ItemsBlock/MovieBlock';
import CategoriesTab from '../../shared/CategoriesTab';
import ShowBlock from './views/ItemsBlock/ShowBlock';
import StatisticsBlock from './views/StatisticsBlock';
import PeopleBlock from './views/PeopleBlock';
import CollectionsBlock from './views/CollectionsBlock';

import "./user-page.scss";
import UserLogs from './views/UserLogs/UserLogs';
import FriendsLogs from './views/FriendsLogs/FriendsLogs';
import UserHeader from './views/UserHeader';
import {EMPTY_LIST_QUERY, LIST_QUERY_PARAMS} from './views/ItemsBlock/listQuery';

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
type TListTab = keyof typeof EMPTY_LIST_MESSAGES;
const LIST_TABS = Object.keys(EMPTY_LIST_MESSAGES) as TListTab[];
const PRIVATE_PROFILE = 'Профиль скрыт настройками приватности';

const getTabKey = (value?: string | null) => TABS.find(tab => tab.key === value || tab.label === value)?.key;
const getErrorStatus = (error: unknown) => error && axios.isAxiosError(error) ? error.response?.status : undefined;

function useProfileList(userId: number, tab: TListTab, enabled: boolean) {
	const config = useMemo(() => enabled ? {url: `/users/user/${userId}/${tab}/`} : null, [enabled, tab, userId]);
	return useFetch<any[]>(config);
}

interface IUserProfile {
	id?: number,
	username: string,
	is_available: boolean,
	is_followed?: boolean,
	last_activity?: string,
	followed_users?: unknown[],
}

function UserProfile({userId, viewerId}: {userId: number, viewerId?: number,}) {
	const bem = useBem('user-page');
	const {http} = useComponents();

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

	const userFetchConfig = useMemo(() => ({url: `/users/user/${userId}/`}), [userId]);
	const {data: user, isLoading, axiosError, fetch} = useFetch<IUserProfile>(userFetchConfig);
	const isCurrentUser = viewerId !== undefined && user?.id === viewerId;
	const isAvailable = Boolean(user?.is_available) && user?.id === userId;
	const [requestedLists, setRequestedLists] = useState<TListTab[]>([]);
	const [isFeedLoaded, setIsFeedLoaded] = useState(false);
	const activeListKey = LIST_TABS.find(tab => tab === activeTab);
	const shouldLoad = (tab: TListTab) => isAvailable && (tab === activeListKey || requestedLists.includes(tab));
	const lists = {
		games: useProfileList(userId, 'games', shouldLoad('games')),
		movies: useProfileList(userId, 'movies', shouldLoad('movies')),
		shows: useProfileList(userId, 'shows', shouldLoad('shows')),
		people: useProfileList(userId, 'people', shouldLoad('people')),
	};
	const onFeedLoad = useCallback(() => setIsFeedLoaded(true), []);
	const isVisibleContentLoaded = activeListKey
		? Array.isArray(lists[activeListKey].data)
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

	const renderList = (key: TListTab, render: (items: any[]) => React.ReactNode) => {
		const list = lists[key];
		if (list.isLoading) {
			return <RequestState status='loading' />;
		}
		if (getErrorStatus(list.axiosError) === 403) {
			return <RequestState status='empty' message={PRIVATE_PROFILE} />;
		}
		if (!Array.isArray(list.data)) {
			return <RequestState status='error' message='Не удалось загрузить список' onRetry={list.fetch} />;
		}
		return list.data.length ? render(list.data) : <RequestState status='empty' message={EMPTY_LIST_MESSAGES[key]} />;
	};

	const setUserStatus = useCallback(async (payload: any) => {
		http.send('PUT', `/users/user/${userId}/follow/`, payload).then(() => {
			fetch();
		}).catch(e => {
			fetch();
		});
	}, [fetch, userId]);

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

	if (isLoading) {
		return <RequestState status='loading' />;
	}
	const errorStatus = getErrorStatus(axiosError);
	if (errorStatus === 404) {
		return <RequestState status='empty' message='Профиль не найден' />;
	}
	if (errorStatus === 403) {
		return <RequestState status='empty' message={PRIVATE_PROFILE} />;
	}
	if (axiosError || !user?.username) {
		return <RequestState status='error' message='Не удалось загрузить профиль' onRetry={fetch} />;
	}

	return (
		<div className={bem.block()}>
			<div className={bem.element('body')}>
				<UserHeader
					user={user}
					lastActivity={lastActivity}
					isCurrentUser={isCurrentUser}
					onToggleFollow={() => setUserStatus({is_following: !user.is_followed})}
				/>

				<CategoriesTab
					className={bem.element('tabs')}
					categories={TABS.map(tab => tab.label)}
					activeCategory={activeCategory}
					onChangeCategory={setActiveCategory}
				>
					{!isAvailable ? <RequestState status='empty' message={PRIVATE_PROFILE} /> : (
						<>
							{activeTab === 'feed' && <UserLogs userId={userId} onLoad={onFeedLoad} />}
							{activeTab === 'games' && renderList('games', games => <GameBlock games={games} />)}
							{activeTab === 'movies' && renderList('movies', movies => <MovieBlock movies={movies} />)}
							{activeTab === 'shows' && renderList('shows', shows => <ShowBlock shows={shows} />)}
							{activeTab === 'collections' && <CollectionsBlock userId={userId} isCurrentUser={isCurrentUser} />}
							{activeTab === 'people' && renderList('people', people => (
								<PeopleBlock people={people} showKnownFor={viewerId !== undefined} />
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
											<FriendsLogs userId={userId} />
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
