import {MdClose} from 'react-icons/md';

import {useBem, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';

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
	const viewerId = useSelector(state => getUser(state)?.id);
	return (
		<div className={bem.block()}>
			<time className={bem.element('time')} dateTime={event.created_at}>
				{timeFormat.format(new Date(event.created_at))}
			</time>
			<CompactAction event={event} item={event.items[0]} showAuthor={showAuthor} />
			{onDelete && viewerId === event.user.id && (
				<button
					type='button'
					className={bem.element('hide')}
					title='Убрать действие из ленты'
					aria-label='Убрать действие из ленты'
					onClick={() => onDelete(event.type, event.id)}
				>
					<MdClose aria-hidden />
				</button>
			)}
		</div>
	);
}
