import {useEffect, useState} from 'react';
import type {RefObject} from 'react';

const HIDE_DISTANCE = 16;
const REVEAL_DISTANCE = 8;

export default function useHideOnScroll(scrollRef: RefObject<HTMLElement | null>, enabled: boolean) {
	const [hidden, setHidden] = useState(false);

	useEffect(() => {
		setHidden(false);
		const container = scrollRef.current;
		if (!enabled || !container) {
			return;
		}

		// Track the turning point so slow swipes count, but tiny reversals do not.
		let anchor = container.scrollTop;
		let isHidden = false;
		const onScroll = () => {
			const bottom = container.scrollHeight - container.clientHeight;
			const top = Math.max(0, Math.min(container.scrollTop, bottom));
			anchor = isHidden ? Math.max(anchor, top) : Math.min(anchor, top);
			const next = isHidden
				? top > REVEAL_DISTANCE && anchor - top < REVEAL_DISTANCE
				: top > 56 && top - anchor >= HIDE_DISTANCE;
			if (next !== isHidden) {
				isHidden = next;
				anchor = top;
				setHidden(next);
			}
		};

		container.addEventListener('scroll', onScroll, {passive: true});
		return () => container.removeEventListener('scroll', onScroll);
	}, [enabled, scrollRef]);

	return enabled && hidden;
}
