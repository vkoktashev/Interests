import {useBem} from 'application/hooks';

import ActivityCard from '../ActivityCard/ActivityCard';
import CompactRow from '../CompactRow/CompactRow';
import './logs-by-day.scss';

import type {IActivityEvent} from '../../../profileApi';

function isSameDay(firstDate: Date, secondDate: Date) {
	return (
		firstDate.getDate() === secondDate.getDate() &&
		firstDate.getMonth() === secondDate.getMonth() &&
		firstDate.getFullYear() === secondDate.getFullYear()
	);
}

function formatDay(date: Date) {
	const today = new Date();
	const yesterday = new Date(today);
	yesterday.setDate(today.getDate() - 1);

	const formattedDate = date.toLocaleDateString('ru-RU', {
		year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
		month: 'long',
		day: 'numeric',
	});

	if (isSameDay(date, today)) {
		return `Сегодня, ${formattedDate}`;
	}
	if (isSameDay(date, yesterday)) {
		return `Вчера, ${formattedDate}`;
	}

	return formattedDate;
}

interface IProps {
	logs: IActivityEvent[],
	showUsername: boolean,
	compactFeed: boolean,
	mobile: boolean,
	onDeleteLog: (type: string, id: number) => void,
}

export default function LogsByDay({logs, showUsername, compactFeed, mobile, onDeleteLog}: IProps) {
	const bem = useBem('logs-by-day');
	const days: {date: Date, events: IActivityEvent[]}[] = [];
	for (const event of logs) {
		const date = new Date(event.type === 'activity' ? event.updated_at : event.created_at);
		const last = days[days.length - 1];
		if (last && isSameDay(last.date, date)) {
			last.events.push(event);
		} else {
			days.push({
				date,
				events: [event],
			});
		}
	}

	return (
		<div className={bem.block({compact: compactFeed, chronological: compactFeed && logs[0]?.type !== 'activity'})}>
			{days.map(({date, events}) => (
				<section key={date.toDateString()}
					className={bem.element('day')}>
					<h3 className={bem.element('date')}>{formatDay(date)}</h3>
					{events.map((event, index) => event.type !== 'activity' ? (
						<CompactRow
							key={event.type + event.id}
							event={event}
							showAuthor={showUsername}
							onDelete={showUsername ? undefined : onDeleteLog}
						/>
					) : (
						<ActivityCard
							key={event.id}
							event={event}
							showAuthor={
								showUsername && (compactFeed || events[index - 1]?.user.id !== event.user.id)
							}
							compact={compactFeed}
							mobile={mobile}
							onDelete={showUsername ? undefined : onDeleteLog}
						/>
					))}
				</section>
			))}
		</div>
	);
}
