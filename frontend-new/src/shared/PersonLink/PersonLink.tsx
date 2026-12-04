import React from 'react';
import {Link} from 'ui/Link';
import {useBem} from 'application/hooks';

import {ROUTE_PERSON} from 'routing/paths';
import './person-link.scss';

interface IPersonLinkProps {
	id: number;
	name: string;
	className?: string;
}

export default function PersonLink({id, name, className}: IPersonLinkProps) {
	const bem = useBem('person-link');

	return (
		<Link
			className={bem(bem.block(), className)}
			toRoute={ROUTE_PERSON}
			toRouteParams={{personId: id}}
		>
			{name}
		</Link>
	);
}
