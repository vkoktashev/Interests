import type {ReactNode} from 'react';
import {useBem} from 'application/hooks';
import './episode-list-panel.scss';

interface Props {
	id: string;
	expanded: boolean;
	children: ReactNode;
}

export default function EpisodeListPanel({id, expanded, children}: Props) {
	const bem = useBem('episode-list-panel');
	return (
		<div id={id} className={bem.block()} inert={!expanded}>
			<div className={bem.element('content')}>{children}</div>
		</div>
	);
}
