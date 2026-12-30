import {useLayoutEffect, useRef} from 'react';
import {useBem} from 'application/hooks';

export default function RollingValue({value, children = value}: {value: number; children?: string | number}) {
	const bem = useBem('rolling-value');
	const previous = useRef({value, children});
	const outgoing = useRef<HTMLSpanElement>(null);
	const incoming = useRef<HTMLSpanElement>(null);

	useLayoutEffect(() => {
		const last = previous.current;
		previous.current = {value, children};
		if (last.children === children || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		const old = outgoing.current;
		const next = incoming.current;
		old.textContent = String(last.children);
		const direction = value < last.value ? 1 : -1;
		const timing = {duration: 300, easing: 'cubic-bezier(.4, 0, .2, 1)'};
		const exit = old.animate([
			{transform: 'translateY(0)', opacity: 1},
			{transform: `translateY(${direction * 100}%)`, opacity: 0},
		], timing);
		exit.onfinish = () => { old.textContent = ''; };
		const enter = next.animate([
			{transform: `translateY(${-direction * 100}%)`, opacity: 0},
			{transform: 'translateY(0)', opacity: 1},
		], timing);
		const resize = next.parentElement.animate([
			{width: old.offsetWidth + 'px'}, {width: next.offsetWidth + 'px'},
		], timing);

		return () => {
			exit.cancel();
			enter.cancel();
			resize.cancel();
			old.textContent = '';
		};
	}, [value, children]);

	return (
		<span className={bem.block()}>
			<span ref={outgoing} aria-hidden className={bem.element('previous')} />
			<span ref={incoming}>{children}</span>
		</span>
	);
}
