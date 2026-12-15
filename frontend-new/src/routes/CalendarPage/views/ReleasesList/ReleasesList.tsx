import {useState} from 'react';

import {useBem} from 'application/hooks';

import {TCalendarEntry} from '../../calendarTypes';
import DayInfo from '../DayInfo';
import './releases-list.scss';

const PAGE_SIZE = 14;

function ReleasesList({entries}: {entries: TCalendarEntry[]}) {
	const bem = useBem('releases-list');
	const [limit, setLimit] = useState(PAGE_SIZE);

	return (
		<section className={bem.block()}
			aria-label='Ближайшие релизы'>
			{entries.slice(0, limit)
				.map(([key, day]) => (
					<DayInfo key={key}
						dateKey={key}
						day={day} />
				))}
			{entries.length > limit && (
				<button type='button'
					className={bem.element('more')}
					onClick={() => setLimit(limit + PAGE_SIZE)}>
					Показать ещё
				</button>
			)}
		</section>
	);
}

export default ReleasesList;
