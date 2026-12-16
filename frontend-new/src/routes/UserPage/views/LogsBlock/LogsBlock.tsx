import {ProfileTabSkeleton} from '../../ProfileSkeleton';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import {getApiErrorStatus, isCancelledApiError} from 'application/api';
import {useBem, useDispatch} from 'application/hooks';
import {showNotification} from 'reducers/notifications';
import {Form, InputField} from 'ui/form';
import RequestState from 'ui/RequestState/RequestState';
import LogsByDay from "./LogsByDay/LogsByDay";
import useWindowDimensions from '../../../../hooks/useWindowDimensions';
import {savedNotification} from '../../../../shared/saveNotifications';
import {useDeleteProfileLogMutation, useProfileFeedQuery} from '../../profileApi';
import type {ILogFilters} from '../../profileApi';
import ItemListFooter from '../ItemsBlock/ItemListFooter/ItemListFooter';
import {DEFAULT_PAGE_SIZE} from '../ItemsBlock/listQuery';
import ListFilterMenu from '../ListFilterMenu';
import "./LogsBlock.scss";

const EMPTY_FILTERS: string[] = [];
const LOG_TYPES = [
	{id: 'game', label: 'Игры'},
	{id: 'movie', label: 'Фильмы'},
	{id: 'show', label: 'Сериалы'},
	{id: 'person', label: 'Люди'},
	{id: 'user', label: 'Пользователи'},
];
const getLogKey = (logType: string, logId: number) => `${logType}_${logId}`;

interface ILogsBlockProps {
	userId: number,
	showUsername?: boolean,
	onLoad?: () => void,
}

function LogsBlock({userId, showUsername = false, onLoad}: ILogsBlockProps) {
	const bem = useBem('LogsBlock');
	const dispatch = useDispatch();
	const form = useForm<ILogFilters>({
		defaultValues: {page: 1, page_size: DEFAULT_PAGE_SIZE, query: '', filters: []},
	});
	const {setValue} = form;
	const {page = 1, page_size: pageSize = DEFAULT_PAGE_SIZE, query = '', filters = EMPTY_FILTERS} = useWatch({control: form.control});
	const logsRef = useRef<HTMLDivElement | null>(null);
	const [deletedLogKeys, setDeletedLogKeys] = useState<Set<string>>(() => new Set());
	const deletedLogKeysRef = useRef(deletedLogKeys);
	const { width } = useWindowDimensions();
	const {currentData: logs, error, isFetching, refetch} = useProfileFeedQuery({
		userId,
		friends: showUsername,
		filters: {page, page_size: pageSize, query, filters},
	}, {refetchOnMountOrArgChange: true});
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
		return hiddenCount ? {...logs, log, count: Math.max(0, logs.count - hiddenCount)} : logs;
	}, [deletedLogKeys, logs]);

	useEffect(() => {
		if (visibleLogs && !error) {
			onLoad?.();
		}
	}, [error, onLoad, visibleLogs]);

	const onDeleteLog = async (logType: string, logId: number) => {
		const key = getLogKey(logType, logId);
		if (showUsername || deletedLogKeysRef.current.has(key)) {
			return;
		}
		const hiddenKeys = new Set(deletedLogKeysRef.current).add(key);
		deletedLogKeysRef.current = hiddenKeys;
		setDeletedLogKeys(hiddenKeys);

		const result = await deleteProfileLog({userId, logId, logType});
		if (result.error) {
			const restoredKeys = new Set(deletedLogKeysRef.current);
			restoredKeys.delete(key);
			deletedLogKeysRef.current = restoredKeys;
			setDeletedLogKeys(restoredKeys);
			if (!isCancelledApiError(result.error)) {
				dispatch(showNotification('Не удалось удалить лог', 'error'));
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
			return <RequestState status='empty' message='Лента недоступна' />;
		}
		if (error || !visibleLogs) {
			return <RequestState status='error' message='Не удалось загрузить ленту' onRetry={refetch} />;
		}
		if (!visibleLogs.log.length) {
			const message = query.trim() || filters.length ? 'По выбранным фильтрам событий нет' : 'Событий пока нет';
			return <RequestState status='empty' message={message} />;
		}
		return (
			<LogsByDay
				logs={visibleLogs}
				showUsername={showUsername}
				compactFeed={Boolean(visibleLogs.compact_feed)}
				onDeleteLog={onDeleteLog}
			/>
		);
	};

	return (
		<div className={bem.block()}>
			<Form methods={form} className={bem.element('header')}>
				<InputField
					name='query'
					placeholder='Поиск'
					inputProps={{'aria-label': 'Поиск по ленте'}}
					fieldLayoutClassName={bem.element('search-input')}
					onChange={() => setValue('page', 1)}
				/>
				<ListFilterMenu
					label='Тип события'
					resetLabel='Сбросить фильтр'
					options={LOG_TYPES}
					selectedIds={filters}
					onToggle={toggleFilter}
					onReset={() => changeFilters(EMPTY_FILTERS)}
				/>
			</Form>
			<div ref={logsRef} className={bem.element('logs')}>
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
