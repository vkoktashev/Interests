import {useMemo, useRef, useState} from 'react';
import Calendar from 'react-calendar';
import {LuChevronLeft, LuChevronRight} from 'react-icons/lu';

import {useReleaseCalendarQuery} from 'api/discoveryApi';
import TabIndicator, {useTabContentMotion} from 'shared/CategoriesTab/TabIndicator';
import {useBem, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import LoadingOverlay from 'ui/LoadingOverlay/LoadingOverlay';
import RequestState from 'ui/RequestState/RequestState';

import pluralizeRu from '../../shared/pluralizeRu';
import './calendar-page.scss';
import {EMPTY_CALENDAR_DAY, ICalendarDay, TCalendarEntry, TCalendarMap} from './calendarTypes';
import './react-calendar.scss';
import ReleasesList from './views/ReleasesList';
import ReleasesSkeleton from './views/ReleasesList/ReleasesSkeleton';

const categories = {
	games: 'Игры',
	movies: 'Фильмы',
	episodes: 'Серии',
};
const types = Object.keys(categories) as (keyof ICalendarDay)[];
type Filter = 'all' | keyof ICalendarDay;

function pad(number: number): string {
	return number < 10 ? `0${number}` : String(number);
}

function toDateKey(date: Date): string {
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function isCalendarDay(value: unknown): value is Partial<ICalendarDay> {
	return Boolean(value) && typeof value === 'object';
}

function normalizeCalendar(data: unknown): TCalendarMap {
	if (!data || typeof data !== 'object') {
		return {};
	}

	return Object.entries(data as Record<string, unknown>)
		.reduce<TCalendarMap>((acc, [date, value]) => {
			if (!isCalendarDay(value)) {
				return acc;
			}

			acc[date] = {
				games: Array.isArray(value.games) ? value.games : [],
				movies: Array.isArray(value.movies) ? value.movies : [],
				episodes: Array.isArray(value.episodes) ? value.episodes : [],
			};

			return acc;
		}, {});
}

function getDayTotal(day: ICalendarDay): number {
	return day.games.length + day.movies.length + day.episodes.length;
}

function getCalendar(data: unknown, filter: Filter) {
	const entries: TCalendarEntry[] = [];
	const totals: Record<string, number> = {};
	let count = 0;
	for (const [key, day] of Object.entries(normalizeCalendar(data))) {
		const filtered =
			filter === 'all'
				? day
				: {
					...EMPTY_CALENDAR_DAY,
					[filter]: day[filter],
				};
		const total = getDayTotal(filtered);
		if (!total) {
			continue;
		}
		entries.push([key, filtered]);
		count += total;
		for (const period of [key.slice(0, 7), key.slice(0, 4)]) {
			totals[period] = (totals[period] || 0) + total;
		}
	}
	entries.sort(([a], [b]) => a.localeCompare(b));
	return {
		entries,
		totals,
		count,
		days: Object.fromEntries(entries),
	};
}

function CalendarPage() {
	const bem = useBem('CalendarPage');
	const user = useSelector(getUser);
	const [personal, setPersonal] = useState(true);
	const isAuthorized = Boolean(user?.id);
	const mode = isAuthorized && personal ? 'personal' : 'public';
	const {currentData: data, isFetching, isError, refetch} = useReleaseCalendarQuery(mode);
	const [filter, setFilter] = useState<Filter>('all');
	const panel = useTabContentMotion(filter);
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	const [selectedDate, setSelectedDate] = useState(today);
	const [calendarKey, setCalendarKey] = useState(0);
	const selectedKey = toDateKey(selectedDate);
	const main = useRef<HTMLDivElement>(null);

	const {entries, totals, count, days} = useMemo(() => getCalendar(data, filter), [data, filter]);
	const upcoming = entries.filter(([key]) => key >= selectedKey);
	if (!days[selectedKey]) {
		upcoming.unshift([selectedKey, EMPTY_CALENDAR_DAY]);
	}

	function showStart() {
		if (main.current && main.current.getBoundingClientRect().top < 64) {
			main.current.scrollIntoView({block: 'start'});
		}
	}

	function selectDate(date: Date) {
		setSelectedDate(date < today ? today : date);
		showStart();
	}

	function tileContent({date, view}: {date: Date, view: string}) {
		const key = toDateKey(date);
		if (view !== 'month') {
			const total = totals[key.slice(0, view === 'year' ? 7 : 4)];
			return <span className={bem.element('total')}>{total || ''}</span>;
		}
		const day = days[key];
		return (
			<span className={bem.element('markers')}>
				{day &&
					types.map(
						type =>
							day[type].length > 0 && (
								<span
									key={type}
									className={bem.element('dot', {[type]: true})}
									role='img'
									aria-label={`${categories[type]}: ${day[type].length}`}
									title={`${categories[type]}: ${day[type].length}`}
								/>
							),
					)}
			</span>
		);
	}

	if (isError && !data) {
		return <RequestState status='error'
			message='Не удалось загрузить календарь'
			onRetry={refetch} />;
	}
	const pending = !data && isFetching;

	return (
		<div className={bem.block()}>
			<header className={bem.element('header')}>
				<div>
					<h1>Календарь релизов</h1>
					{pending ? (
						<span className={bem.element('placeholder', {stats: true})} aria-hidden='true' />
					) : (
						<p aria-live='polite'>
							{count} {pluralizeRu(count, 'релиз', 'релиза', 'релизов')} · {entries.length}{' '}
							{pluralizeRu(entries.length, 'день', 'дня', 'дней')} с релизами
						</p>
					)}
				</div>
				{isAuthorized && (
					<div className={bem.element('modes')}
						role='group'
						aria-label='Календарь'>
						<button type='button'
							aria-pressed={personal}
							onClick={() => setPersonal(true)}>
							Мои релизы
						</button>
						<button type='button'
							aria-pressed={!personal}
							onClick={() => setPersonal(false)}>
							Все релизы сайта
						</button>
					</div>
				)}
			</header>
			<LoadingOverlay active={isFetching && !pending}
				spinner
				text='Обновляем календарь…'>
				<div className={bem.element('main')}
					ref={main}>
					<aside className={bem.element('sidebar')}>
						<button
							type='button'
							className={bem.element('today')}
							onClick={() => {
								selectDate(today);
								setCalendarKey(key => key + 1);
							}}
						>
							Сегодня
						</button>
						<Calendar
							key={calendarKey}
							value={selectedDate}
							onClickDay={selectDate}
							onClickMonth={selectDate}
							onActiveStartDateChange={({activeStartDate, view, action}) => {
								if (view === 'month' && activeStartDate && (action === 'next' || action === 'prev')) {
									selectDate(activeStartDate);
								}
							}}
							minDetail='decade'
							locale='ru-RU'
							formatMonthYear={(_, date) =>
								date.toLocaleDateString('ru-RU', {month: 'long'}) + ' ' + date.getFullYear()
							}
							minDate={today}
							prev2Label={null}
							next2Label={null}
							prevLabel={<LuChevronLeft />}
							nextLabel={<LuChevronRight />}
							prevAriaLabel='Назад'
							nextAriaLabel='Вперёд'
							tileContent={tileContent}
						/>
						<div className={bem.element('filters')}
							role='group'
							aria-label='Тип релиза'>
							{(['all', ...types] as const).map(type => (
								<button
									type='button'
									key={type}
									aria-pressed={filter === type}
									onClick={() => {
										setFilter(type);
										showStart();
									}}
								>
									{type !== 'all' && <span className={bem.element('dot', {[type]: true})} />}
									{type === 'all' ? 'Все' : categories[type]}
								</button>
							))}
							<TabIndicator active={filter} filled />
						</div>
					</aside>
					<div ref={panel}>
						{pending ? <ReleasesSkeleton /> : (
							<ReleasesList
								key={`${mode}-${selectedKey}-${filter}`}
								entries={upcoming}
							/>
						)}
					</div>
				</div>
			</LoadingOverlay>
		</div>
	);
}

export default CalendarPage;
