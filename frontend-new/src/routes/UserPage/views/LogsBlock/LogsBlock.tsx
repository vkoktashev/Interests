import React, {useEffect, useMemo, useRef, useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import { FaAngleDown, FaAngleUp } from "react-icons/fa";
import {getApiErrorStatus, isCancelledApiError} from 'application/api';
import {useBem, useDispatch} from 'application/hooks';
import {showNotification} from 'reducers/notifications';
import {DropDownField, Form, InputField} from 'ui/form';
import Pagination from 'ui/Pagination/Pagination';
import RequestState from 'ui/RequestState/RequestState';
import LogsByDay from "./LogsByDay/LogsByDay";
import useWindowDimensions from '../../../../hooks/useWindowDimensions';
import {savedNotification} from '../../../../shared/saveNotifications';
import {useDeleteProfileLogMutation, useProfileFeedQuery} from '../../profileApi';
import type {ILogFilters} from '../../profileApi';
import "./LogsBlock.scss";

const EMPTY_FILTERS: string[] = [];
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
		defaultValues: {page: 1, page_size: 25, query: '', filters: []},
	});
	const {setValue} = form;
	const {page = 1, page_size: pageSize = 25, query = '', filters = EMPTY_FILTERS} = useWatch({control: form.control});
	const logsRef = useRef<HTMLDivElement | null>(null);
	const [collapse, setCollapse] = useState(true);
	const [deletedLogKeys, setDeletedLogKeys] = useState<Set<string>>(() => new Set());
	const deletedLogKeysRef = useRef(deletedLogKeys);
	const { width } = useWindowDimensions();
	const {currentData: logs, error, isFetching, refetch} = useProfileFeedQuery({
		userId,
		friends: showUsername,
		filters: {page, page_size: pageSize, query, filters},
	}, {refetchOnMountOrArgChange: true});
	const [deleteProfileLog] = useDeleteProfileLogMutation();

	const toggleCollapse = () => {
		setCollapse(!collapse);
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
			return <RequestState status='loading' />;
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
			<Form methods={form}>
				<div className='LogsBlock__header'>
					<div className={bem.element('row')}>
						<div className={bem.element('row', 'stretch')}>
								<InputField
									name='query'
									placeholder='Поиск'
									label={__('Поиск')}
									inputProps={{'aria-label': 'Поиск'}}
									fieldLayoutClassName='LogsBlock__search-input'
									onChange={() => setValue('page', 1)}
								/>
							<button
								type='button'
								className='LogsBlock__mobile-expand'
								onClick={toggleCollapse}
							>
								{collapse
									? <FaAngleDown />
									: <FaAngleUp />}
							</button>
						</div>

						<DropDownField
							name='filters'
							label={"Тип логов"}
							items={[
								{ id: "game", label: "Игры" },
								{ id: "movie", label: "Фильмы" },
								{ id: "show", label: "Сериал" },
								{ id: "person", label: "Люди" },
								{ id: "user", label: "Пользователи" },
							]}
							multiple
							showReset
							fieldLayoutClassName={bem.element('dropdown', {hidden: collapse && width < 540})}
							onChange={() => setValue('page', 1)}
						/>
					</div>
					<DropDownField
						name='page_size'
						label={__('Записей на странице')}
						items={[5, 10, 25, 50, 100].map(item => ({id: item, label: item}))}
						fieldLayoutClassName={bem.element('dropdown', {hidden: collapse && width < 540})}
						onChange={() => setValue('page', 1)}
					/>
				</div>
			</Form>
			<div ref={logsRef} className={bem.element('logs')}>
				{renderLogs()}
			</div>
			{!error && visibleLogs?.count > pageSize && <Pagination
				aroundCount={3}
				list={{
					total: visibleLogs.count,
					page,
					pageSize,
				}}
				showSteps
				onChange={nextPage => {
					setValue('page', nextPage);
					logsRef.current?.scrollIntoView({
						behavior: 'smooth',
						block: 'start',
					});
				}}
			/>}
		</div>
	);
}

export default LogsBlock;
