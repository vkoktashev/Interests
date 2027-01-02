import * as Popover from '@radix-ui/react-popover';
import {useId} from 'react';
import {MdClose} from 'react-icons/md';

import {useBem, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {Button} from 'ui/form';

import type {IActivityEvent} from '../../profileApi';
import './hide-log-button.scss';

interface HideLogButtonProps {
	event: IActivityEvent,
	className: string,
	onDelete: (type: string, id: number) => void,
}

export default function HideLogButton({event, className, onDelete}: HideLogButtonProps) {
	const bem = useBem('hide-log-confirm');
	const viewerId = useSelector(state => getUser(state)?.id);
	const titleId = useId();
	const descriptionId = useId();
	if (viewerId !== event.user.id) return null;

	const bothFeeds = event.type.startsWith('source_');
	const label = bothFeeds ? 'Убрать действие из ленты' : 'Скрыть из ленты';

	return (
		<Popover.Root>
			<Popover.Trigger className={className} title={label} aria-label={label}>
				<MdClose aria-hidden />
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Content
					className={bem.block()}
					side='top'
					align='end'
					sideOffset={6}
					collisionPadding={12}
					aria-labelledby={titleId}
					aria-describedby={descriptionId}
				>
					<strong id={titleId}>
						{bothFeeds ? 'Убрать действие из обеих лент?' : 'Скрыть запись из ленты?'}
					</strong>
					<p className={bem.element('description')} id={descriptionId}>
						История действий и статистика сохранятся.
					</p>
					<div className={bem.element('actions')}>
						<Popover.Close asChild>
							<Button size='sm' outline label='Отмена' />
						</Popover.Close>
						<Button
							size='sm'
							label={bothFeeds ? 'Убрать' : 'Скрыть'}
							onClick={() => onDelete(event.type, event.id)}
						/>
					</div>
				</Popover.Content>
			</Popover.Portal>
		</Popover.Root>
	);
}
