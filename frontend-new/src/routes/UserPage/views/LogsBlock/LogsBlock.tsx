import React, {useEffect, useMemo, useRef, useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';

import {useUpdateCompactFeedMutation} from 'api/settingsApi';
import {getApiErrorStatus, isCancelledApiError} from 'application/api';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {showNotification} from 'reducers/notifications';
import RequestState from 'ui/RequestState/RequestState';
import {Form, InputField} from 'ui/form';

import useWindowDimensions from '../../../../hooks/useWindowDimensions';
import {savedNotification} from '../../../../shared/saveNotifications';
import {ProfileTabSkeleton} from '../../ProfileSkeleton';
import {useDeleteProfileLogMutation, useMarkFriendsSeenMutation, useProfileFeedQuery} from '../../profileApi';
import ItemListFooter from '../ItemsBlock/ItemListFooter/ItemListFooter';
import {DEFAULT_PAGE_SIZE} from '../ItemsBlock/listQuery';
import ListFilterMenu from '../ListFilterMenu';
import './LogsBlock.scss';
import LogsByDay from './LogsByDay/LogsByDay';

import type {ILogFilters} from '../../profileApi';

const EMPTY_FILTERS: string[] = [];
const ACTIONS = [
	{
		id: 'review',
		label: 'Отзывы',
	},
	{
		id: 'score',
		label: 'Оценки',
	},
	{
		id: 'actor_likes',
		label: 'Игра актёров',
	},
	{
		id: 'director_likes',
		label: 'Режиссура',
	},
	{
		id: 'finished',
		label: 'Завершённое',
	},
	{
		id: 'plans',
		label: 'В планах',
	},
];
const LOG_TYPES = [
	{
		id: 'game',
		label: 'Игры',
	},
	{
		id: 'movie',
		label: 'Фильмы',
	},
	{
		id: 'show',
		label: 'Сериалы',
	},
	{
		id: 'person',
		label: 'Люди',
	},
	{
		id: 'user',
		label: 'Пользователи',
	},
];
const getLogKey = (logType: string, logId: number) => `${logType}_${logId}`;

interface ILogsBlockProps {
	userId: number,
	showUsername?: boolean,
}

function LogsBlock({userId, showUsername = false}: ILogsBlockProps) {
	const bem = useBem('LogsBlock');
	const dispatch = useDispatch();
	const form = useForm<ILogFilters>({
		defaultValues: {
			page: 1,
			page_size: DEFAULT_PAGE_SIZE,
			query: '',
			filters: [],
			actions: [],
		},
	});
	const {setValue} = form;
	const {
		page = 1,
		page_size: pageSize = DEFAULT_PAGE_SIZE,
		query = '',
		filters = EMPTY_FILTERS,
		actions = EMPTY_FILTERS,
	} = useWatch({control: form.control});
	const logsRef = useRef<HTMLDivElement | null>(null);
	const [deletedLogKeys, setDeletedLogKeys] = useState<Set<string>>(() => new Set());
	const deletedLogKeysRef = useRef(deletedLogKeys);
	const {width} = useWindowDimensions();
	const viewerId = useSelector(state => getUser(state)?.id);
	const [guestCompact, setGuestCompact] = useState(false);
	const {
		currentData: logs,
		data: lastFeed,
		error,
		isFetching,
		refetch,
	} = useProfileFeedQuery(
		{
			userId,
			friends: showUsername,
			guestCompact: !viewerId && guestCompact,
			filters: {
				page,
				page_size: pageSize,
				query,
				filters,
				actions,
			},
		},
		{refetchOnMountOrArgChange: true},
	);
	const [markSeen] = useMarkFriendsSeenMutation();
	const seenThrough = showUsername && page === 1 && !query && !filters.length && !actions.length
		&& !isFetching && !error ? logs?.seen_through : undefined;
	useEffect(() => {
		if (!seenThrough) return;
		if (!document.hidden) {
			markSeen(seenThrough);
			return;
		}
		const onVisible = () => markSeen(seenThrough);
		document.addEventListener('visibilitychange', onVisible, {once: true});
		return () => document.removeEventListener('visibilitychange', onVisible);
	}, [markSeen, seenThrough]);

	const [saveCompact, {
		isLoading: isSaving,
		isSuccess: saved,
		originalArgs: pendingCompact,
	}] = useUpdateCompactFeedMutation();
	const compact = viewerId ? Boolean(lastFeed?.compact_feed) : guestCompact;
	const changeCompact = async (checked: boolean) => {
		if (!viewerId) {
			setValue('page', 1);
			setGuestCompact(checked);
			return;
		}
		const result = await saveCompact(checked);
		if (!result.error) {
			setValue('page', 1);
		}
		if (result.error && !isCancelledApiError(result.error)) {
			dispatch(showNotification('Не удалось сохранить вид ленты', 'error'));
		}
	};
	const [deleteProfileLog] = useDeleteProfileLogMutation();

	const changeFilters = (nextFilters: string[]) => {
		setValue('page', 1);
		setValue('filters', nextFilters);
	};

	const toggleFilter = (id: string, checked: boolean) => {
		const currentFilters = form.getValues('filters');
		changeFilters(checked ? [...currentFilters, id] : currentFilters.filter(filter => filter !== id));
	};

	const visibleLogs = useMemo(() => {
		if (!Array.isArray(logs?.log)) {
			return undefined;
		}
		const log = logs.log.filter(item => !deletedLogKeys.has(getLogKey(item.type, item.id)));
		const hiddenCount = logs.log.length - log.length;
		return hiddenCount
			? {
					...logs,
					log,
					count: Math.max(0, logs.count - hiddenCount),
				}
			: logs;
	}, [deletedLogKeys, logs]);

	const onDeleteLog = async (logType: string, logId: number) => {
		const key = getLogKey(logType, logId);
		if (showUsername || deletedLogKeysRef.current.has(key)) {
			return;
		}
		const message = logType.startsWith('source_')
			? 'Убрать это действие из обеих лент? История и статистика сохранятся.'
			: 'Скрыть эту запись из ленты? История действий и статистика сохранятся.';
		if (!window.confirm(message)) {
			return;
		}
		const hiddenKeys = new Set(deletedLogKeysRef.current)
			.add(key);
		deletedLogKeysRef.current = hiddenKeys;
		setDeletedLogKeys(hiddenKeys);

		const result = await deleteProfileLog({
			userId,
			logId,
			logType,
		});
		if (result.error) {
			const restoredKeys = new Set(deletedLogKeysRef.current);
			restoredKeys.delete(key);
			deletedLogKeysRef.current = restoredKeys;
			setDeletedLogKeys(restoredKeys);
			if (!isCancelledApiError(result.error)) {
				dispatch(showNotification('Не удалось скрыть событие', 'error'));
			}
		} else {
			dispatch(savedNotification());
		}
	};

	const renderLogs = () => {
		if (isFetching && !visibleLogs) {
			return <ProfileTabSkeleton tab='feed' />;
		}
		if (getApiErrorStatus(error) === 403) {
			return <RequestState status='empty'
				message='Лента недоступна' />;
		}
		if (error || !visibleLogs) {
			return <RequestState status='error'
				message='Не удалось загрузить ленту'
				onRetry={refetch} />;
		}
		if (!visibleLogs.log.length) {
			const message =
				query.trim() || filters.length || actions.length
					? 'По выбранным фильтрам событий нет'
					: 'Событий пока нет';
			return <RequestState status='empty'
				message={message} />;
		}
		return (
			<LogsByDay
				logs={visibleLogs.log}
				showUsername={showUsername}
				compactFeed={compact}
				mobile={width <= 540}
				onDeleteLog={onDeleteLog}
			/>
		);
	};

	return (
		<div className={bem.block()}>
			<Form methods={form}
				className={bem.element('header')}>
				<InputField
					name='query'
					placeholder='Поиск'
					inputProps={{'aria-label': 'Поиск по ленте'}}
					fieldLayoutClassName={bem.element('search-input')}
					onChange={() => setValue('page', 1)}
				/>
				<ListFilterMenu
					label='Контент'
					resetLabel='Сбросить фильтр'
					options={LOG_TYPES}
					selectedIds={filters}
					onToggle={toggleFilter}
					onReset={() => changeFilters(EMPTY_FILTERS)}
				/>
				<ListFilterMenu
					label='Действия'
					resetLabel='Сбросить фильтр'
					options={ACTIONS}
					selectedIds={actions}
					onToggle={id => {
						setValue('page', 1);
						setValue(
							'actions',
							actions.includes(id) ? actions.filter(value => value !== id) : [...actions, id],
						);
					}}
					onReset={() => {
						setValue('page', 1);
						setValue('actions', []);
					}}
				/>
				<label className={bem.element('compact')}>
					Компактно
					<input
						type='checkbox'
						role='switch'
						className={bem.element('switch')}
						checked={isSaving || (saved && isFetching) ? pendingCompact : compact}
						disabled={isSaving || (Boolean(viewerId) && (!logs || isFetching))}
						onChange={event => void changeCompact(event.target.checked)}
					/>
				</label>
			</Form>
			<div ref={logsRef}
				className={bem.element('logs')}>
				{renderLogs()}
			</div>
			<ItemListFooter
				compact={width <= 540}
				list={{
					total: error ? 0 : (visibleLogs?.count ?? 0),
					page,
					pageSize,
				}}
				onPageChange={nextPage => {
					setValue('page', nextPage);
					logsRef.current?.scrollIntoView({
						behavior: 'smooth',
						block: 'start',
					});
				}}
				onPageSizeChange={size => {
					setValue('page', 1);
					setValue('page_size', size);
				}}
			/>
		</div>
	);
}

export default LogsBlock;
