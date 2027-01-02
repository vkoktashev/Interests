import {useBem} from 'application/hooks';
import {Skeleton} from 'ui/Skeleton/Skeleton';

export default function ReleasesSkeleton() {
	const day = useBem('day-info');
	const bem = useBem('CalendarPage');

	return (
		<Skeleton label='Загрузка релизов'>
			<div className={day.block()} aria-hidden='true'>
				<div className={day.element('header')}>
					<span className={bem.element('placeholder', {date: true})} />
				</div>
				{[1, 2, 3].map(row => (
					<div
						key={row}
						className={day.element('release')}
					>
						<span className={bem(day.element('cover'), bem.element('placeholder'))} />
						<div>
							<span className={bem.element('placeholder', {name: true})} />
							<span className={bem.element('placeholder', {meta: true})} />
						</div>
					</div>
				))}
			</div>
		</Skeleton>
	);
}
