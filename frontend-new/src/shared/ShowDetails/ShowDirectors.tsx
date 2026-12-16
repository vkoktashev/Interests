import {Fragment} from 'react';
import {Link} from 'react-router';

import {getRouteHref} from 'routing/navigation';
import {ROUTE_PERSON} from 'routing/paths';

import type {IPersonCardItem} from '../PersonCard';

interface ShowDirectorsProps {
	className: string,
	people?: IPersonCardItem[],
	fallback?: string,
}

export default function ShowDirectors({className, people, fallback}: ShowDirectorsProps) {
	if (!people?.length && !fallback) {return null;}
	const multiple = people?.length ? people.length > 1 : fallback?.includes(',');

	return (
		<dl className={className}>
			<dt>{multiple ? 'Режиссёры' : 'Режиссёр'}</dt>
			<dd>
				{people?.length
					? people.map((person, index) => (
						<Fragment key={person.id}>
							{index > 0 && ', '}
							<Link to={getRouteHref(ROUTE_PERSON, {personId: person.id})}>{person.name}</Link>
						</Fragment>
					))
					: fallback}
			</dd>
		</dl>
	);
}
