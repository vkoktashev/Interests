import {ProfileHeaderSkeleton, ProfileTabSkeleton} from './ProfileSkeleton';
import React, {useCallback, useEffect, useRef} from 'react';
import type {ComponentProps} from 'react';
import {useParams} from 'react-router';
import {useQueryParams, StringParam} from "use-query-params";

import {getApiErrorStatus, isCancelledApiError} from 'application/api';
import TabIndicator, {useTabContentMotion} from 'shared/CategoriesTab/TabIndicator';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {showNotification} from 'reducers/notifications';
import RequestState from 'ui/RequestState/RequestState';

import GameBlock from './views/ItemsBlock/GameBlock';
import FriendBlock from '../../shared/FriendBlock';
import MovieBlock from './views/ItemsBlock/MovieBlock';
import {LuChevronDown} from 'react-icons/lu';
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
	friends: 'Подписок пока нет',
};
const LIST_TABS = Object.keys(EMPTY_LIST_MESSAGES) as TProfileListTab[];
const PRIVATE_PROFILE = 'Профиль скрыт настройками приватности';

const getTabKey = (value?: string | null) => TABS.find(tab => tab.key === value || tab.label === value)?.key;

interface ProfileListProps {
	userId: number,
	tab: TProfileListTab,
	table: boolean,
	showKnownFor: boolean,
}

function ProfileList({userId, tab, table, showKnownFor}: ProfileListProps) {
	const {currentData: items, isFetching, error, refetch} = useProfileListQuery(
		{userId, tab},
		{refetchOnMountOrArgChange: true},
	);
	if (isFetching && !items) {
		return <ProfileTabSkeleton tab={tab} table={table} />;
	}
	if (getApiErrorStatus(error) === 403) {
		return <RequestState status='empty' message={PRIVATE_PROFILE} />;
	}
	if (error || !Array.isArray(items)) {
		return <RequestState status='error' message='Не удалось загрузить список' onRetry={refetch} />;
	}
	if (!items.length) {
		return <RequestState status='empty' message={EMPTY_LIST_MESSAGES[tab]} />;
	}
	switch (tab) {
		case 'games':
			return <GameBlock games={items} />;
		case 'movies':
			return <MovieBlock movies={items} />;
		case 'shows':
			return <ShowBlock shows={items} />;
		case 'people':
			return <PeopleBlock people={items as ComponentProps<typeof PeopleBlock>['people']} showKnownFor={showKnownFor} />;
		case 'friends':
			return <FriendBlock users={items as ComponentProps<typeof FriendBlock>['users']} />;
	}
}

function ProfileNavigation({active, onChange}: {active: string, onChange: (key: string) => void}) {
	const bem = useBem('profile-navigation');
	const selected = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		const button = selected.current;
		const row = button?.parentElement;
		if (!row) {
			return;
		}
		const observer = new ResizeObserver(() => {
			const padding = parseFloat(getComputedStyle(row).paddingLeft);
			const end = button.offsetLeft + button.offsetWidth;
			if (button.offsetLeft >= row.scrollLeft + padding && end <= row.scrollLeft + row.clientWidth - 24) {
				return;
			}
			const previous = button.previousElementSibling as HTMLElement | null;
			const start = previous && end - previous.offsetLeft <= row.clientWidth - padding - 24 ? previous : button;
			row.scrollLeft = start.offsetLeft - padding;
		});
		observer.observe(row);
		return () => observer.disconnect();
	}, [active]);

	return (
		<nav className={bem.block()} aria-label='Разделы профиля'>
			<div className={bem.element('row')}>
				{TABS.map(({key, label}) => (
					<button
						key={key}
						type='button'
						ref={key === active ? selected : undefined}
						className={bem.element('tab')}
						aria-current={key === active ? 'page' : undefined}
						onClick={() => onChange(key)}
					>
						{label}
					</button>
				))}
				<TabIndicator active={active} />
			</div>
			<div className={bem.element('picker')}>
				<LuChevronDown aria-hidden />
				<select aria-label='Все разделы профиля' value={active} onChange={event => onChange(event.target.value)}>
					{TABS.map(({key, label}) => <option key={key} value={key}>{label}</option>)}
				</select>
			</div>
		</nav>
	);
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
	const activeTab = getTabKey(urlQuery.сategory ?? urlQuery.tab) || DEFAULT_TAB;
	const panel = useTabContentMotion(activeTab);

	useEffect(() => {
		if (urlQuery.сategory !== undefined) {
			const legacyTab = getTabKey(urlQuery.сategory);
			setUrlQuery({
				tab: legacyTab && legacyTab !== DEFAULT_TAB ? legacyTab : undefined,
				сategory: undefined,
			}, 'replaceIn');
		}
	}, [urlQuery.сategory]);

	const setActiveCategory = useCallback((tabKey: string) => {
		if (tabKey === activeTab) {
			return;
		}
		setUrlQuery({
			tab: tabKey === DEFAULT_TAB ? undefined : tabKey,
			...EMPTY_LIST_QUERY,
		}, 'pushIn');
	}, [activeTab, setUrlQuery]);

	const {currentData: user, isFetching, error, refetch} = useUserProfileQuery(userId, {refetchOnMountOrArgChange: true});
	const [followProfile, {isLoading: isUpdatingFollow}] = useFollowProfileMutation();
	const isCurrentUser = userId === viewerId;
	const isPrivate = user?.is_available === false;
	const activeListKey = LIST_TABS.find(tab => tab === activeTab);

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
			document.title = `Профиль ${user.username}`;
		}
	}, [user?.username]);

	const errorStatus = getApiErrorStatus(error);
	if (errorStatus === 404) {
		return <RequestState status='empty' message='Профиль не найден' />;
	}
	if (errorStatus === 403) {
		return <RequestState status='empty' message={PRIVATE_PROFILE} />;
	}
	const renderHeader = () => {
		if (isFetching && !user) {
			return <ProfileHeaderSkeleton />;
		}
		if (error || !user?.username) {
			return <RequestState status='error' message='Не удалось загрузить профиль' onRetry={refetch} />;
		}
		return (
			<UserHeader
				user={user}
				isCurrentUser={isCurrentUser}
				isFollowPending={isUpdatingFollow || isFetching}
				onToggleFollow={toggleFollow}
			/>
		);
	};

	const backdrop = !isPrivate && !error && user?.backdrop_path;

	return (
		<div className={bem.block({backdrop: !!backdrop})}>
			{backdrop && <img className={bem.element('background')} src={backdrop} alt='' />}
			<div className={bem.element('body')}>
				<div className={bem.element('summary')}>
					{renderHeader()}
					{!isPrivate && <ProfileNavigation active={activeTab} onChange={setActiveCategory} />}
				</div>
				<div ref={panel} className={bem.element('content')}>
					{isPrivate ? <RequestState status='empty' message={PRIVATE_PROFILE} /> : (
						<>
							{activeTab === 'feed' && <LogsBlock userId={userId} />}
							{activeListKey && (
								<ProfileList
									userId={userId}
									tab={activeListKey}
									table={urlQuery.view === 'table'}
									showKnownFor={viewerId !== undefined}
								/>
							)}
							{activeTab === 'collections' && <CollectionsBlock userId={userId} isCurrentUser={isCurrentUser} />}
							{activeTab === 'stats' && <StatisticsBlock userId={userId} />}
							{activeTab === 'friends' && isCurrentUser && (
								<>
									<h4 className={bem.element('friends-header')}>Активность друзей</h4>
									<LogsBlock userId={userId} showUsername />
								</>
							)}
						</>
					)}
				</div>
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
