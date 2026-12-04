import React, {useEffect, useRef, useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import { FaAngleDown, FaAngleUp } from "react-icons/fa";
import {useBem} from 'application/hooks';
import {DropDownField, Form, InputField} from 'ui/form';
import Pagination from 'ui/Pagination/Pagination';
import RequestState from 'ui/RequestState/RequestState';
import axios from 'axios';
import LogsByDay from "./LogsByDay/LogsByDay";
import useWindowDimensions from '../../../../hooks/useWindowDimensions';
import "./LogsBlock.scss";

export interface ILogFilters {
	page: number,
	page_size: number,
	query: string,
	filters: string[],
}

const EMPTY_FILTERS: string[] = [];

interface ILogsBlockProps {
	logs: {count: number, log: any[], compact_feed?: boolean},
	showUsername?: boolean,
	onDeleteLog: (logType: string, logId: number) => void,
	reloadKey?: number,
	loadLogs: (values: ILogFilters) => Promise<void>,
	className?: string,
}

function LogsBlock(props: ILogsBlockProps) {
	const bem = useBem('LogsBlock');
	const form = useForm<ILogFilters>({
		defaultValues: {page: 1, page_size: 25, query: '', filters: []},
	});
	const {setValue} = form;
	const {page = 1, page_size: pageSize = 25, query = '', filters = EMPTY_FILTERS} = useWatch({control: form.control});
	const {loadLogs, reloadKey} = props;
	const logsRef = useRef<HTMLDivElement | null>(null);
	const [collapse, setCollapse] = useState(true);
	const [status, setStatus] = useState<'loading' | 'ready' | 'error' | 'private'>('loading');
	const [retryKey, setRetryKey] = useState(0);
	const { width } = useWindowDimensions();

	const toggleCollapse = () => {
		setCollapse(!collapse);
	};

	useEffect(() => {
		let active = true;
		setStatus('loading');
		loadLogs({page, page_size: pageSize, query, filters})
			.then(() => {
				if (active) {
					setStatus('ready');
				}
			})
			.catch(error => {
				if (active) {
					setStatus(error && axios.isAxiosError(error) && error.response?.status === 403 ? 'private' : 'error');
				}
			});
		return () => { active = false; };
	}, [filters, loadLogs, page, pageSize, query, reloadKey, retryKey]);

	const renderLogs = () => {
		if (status === 'loading') {
			return <RequestState status='loading' />;
		}
		if (status === 'private') {
			return <RequestState status='empty' message='Лента недоступна' />;
		}
		if (status === 'error' || !Array.isArray(props.logs?.log)) {
			return <RequestState status='error' message='Не удалось загрузить ленту' onRetry={() => setRetryKey(key => key + 1)} />;
		}
		if (!props.logs.log.length) {
			const message = query.trim() || filters.length ? 'По выбранным фильтрам событий нет' : 'Событий пока нет';
			return <RequestState status='empty' message={message} />;
		}
		return (
			<LogsByDay
				logs={props.logs}
				showUsername={!!props.showUsername}
				compactFeed={Boolean(props.logs.compact_feed)}
				onDeleteLog={props.onDeleteLog}
			/>
		);
	};

	return (
		<div className={bem(bem.block(), props.className)}>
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
			{status === 'ready' && props.logs?.count > pageSize && <Pagination
				aroundCount={3}
				list={{
					total: props.logs.count,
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
