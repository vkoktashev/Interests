import {useBem} from 'application/hooks';

import HideLogButton from '../HideLogButton';
import CompactAction from './CompactAction';
import './compact-row.scss';

import type {IActivityEvent} from '../../../profileApi';

interface IProps {
	event: IActivityEvent,
	showAuthor: boolean,
	onDelete?: (type: string, id: number) => void,
}

const timeFormat = new Intl.DateTimeFormat('ru-RU', {hour: '2-digit', minute: '2-digit'});

export default function CompactRow({event, showAuthor, onDelete}: IProps) {
	const bem = useBem('compact-row');
	return (
		<div className={bem.block()}>
			<time className={bem.element('time')} dateTime={event.created_at}>
				{timeFormat.format(new Date(event.created_at))}
			</time>
			<CompactAction event={event} item={event.items[0]} showAuthor={showAuthor} />
			{onDelete && <HideLogButton className={bem.element('hide')} event={event} onDelete={onDelete} />}
		</div>
	);
}
