import {useEffect, useRef, useState} from 'react';

import {useBem} from 'application/hooks';

interface MediaOverviewProps {
	className: string,
	text: string,
}

export default function MediaOverview({className, text}: MediaOverviewProps) {
	const bem = useBem('media-overview');
	const [isOverviewExpanded, setOverviewExpanded] = useState(false);
	const overviewRef = useRef<HTMLParagraphElement>(null);
	const [hasOverflow, setHasOverflow] = useState(false);

	useEffect(() => {
		const paragraph = overviewRef.current;
		if (!paragraph || isOverviewExpanded) {
			return;
		}
		const measure = () => setHasOverflow(paragraph.scrollHeight > paragraph.clientHeight + 1);
		const observer = new ResizeObserver(measure);
		observer.observe(paragraph);
		return () => observer.disconnect();
	}, [text, isOverviewExpanded]);

	return (
		<div className={className}>
			<p
				ref={overviewRef}
				className={bem.block({collapsed: !isOverviewExpanded})}
			>
				{text}
			</p>
			{(hasOverflow || isOverviewExpanded) && (
				<button type='button'
					aria-expanded={isOverviewExpanded}
					onClick={() => setOverviewExpanded(prev => !prev)}>
					{isOverviewExpanded ? 'Свернуть' : 'Показать полностью'}
				</button>
			)}
		</div>
	);
}
