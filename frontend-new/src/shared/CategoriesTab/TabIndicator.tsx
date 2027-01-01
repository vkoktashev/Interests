import {useLayoutEffect, useRef} from 'react';
import {useBem} from 'application/hooks';
import './tab-indicator.scss';

export default function TabIndicator({active, filled = false}: {active: string; filled?: boolean}) {
	const bem = useBem('tab-indicator');
	const ref = useRef<HTMLSpanElement>(null);

	useLayoutEffect(() => {
		const marker = ref.current;
		const row = marker.parentElement;
		const button = row.querySelector<HTMLElement>(
			':scope > button:is([aria-selected="true"], [aria-pressed="true"]), :scope > label:has(:checked)',
		);
		if (!button) return;

		// Coordinates relative to the row also work for scrolling and wrapped tabs.
		const measure = () => {
			const y = button.offsetTop + (filled ? 0 : button.offsetHeight);
			marker.style.transform = `translate(${button.offsetLeft}px, ${y}px)`;
			marker.style.width = `${button.offsetWidth}px`;
			if (filled) marker.style.height = `${button.offsetHeight}px`;
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(row);
		row.querySelectorAll(':scope > :is(button, label)').forEach(tab => observer.observe(tab));
		return () => observer.disconnect();
	}, [active, filled]);

	return <span ref={ref} aria-hidden className={bem.block({filled})} />;
}

export function useTabContentMotion(active?: string) {
	const panel = useRef<HTMLDivElement>(null);
	const previous = useRef(active);
	useLayoutEffect(() => {
		const changed = previous.current !== active;
		previous.current = active;
		if (!changed || !panel.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		const animation = panel.current.animate(
			[{opacity: .45}, {opacity: 1}],
			{duration: 200, easing: 'ease-out'},
		);
		return () => animation.cancel();
	}, [active]);
	return panel;
}
