import {useBem} from 'application/hooks';
import './theme-icon.scss';

// Matching Bézier segments let the upper-right arc bend into the crescent.
const SUN = 'M12 8 C13.06 8 14.08 8.42 14.83 9.17 C15.58 9.92 16 10.94 16 12 C16 14.21 14.21 16 12 16 C9.79 16 8 14.21 8 12 C8 9.79 9.79 8 12 8 Z';
const MOON = 'M12 3 C11 5.6 11.62 8.48 13.6 10.4 C15.52 12.38 18.4 13 21 12 C21 16.97 16.97 21 12 21 C7.03 21 3 16.97 3 12 C3 7.03 7.03 3 12 3 Z';

export default function ThemeIcon({dark}: {dark: boolean}) {
	const bem = useBem('theme-icon');

	return (
		<svg
			className={bem.block({moon: !dark})}
			viewBox='0 0 24 24'
			width='1em'
			height='1em'
			fill='none'
			stroke='currentColor'
			strokeWidth='2'
			strokeLinecap='round'
			strokeLinejoin='round'
			aria-hidden
		>
			<path className={bem.element('disc')} d={dark ? SUN : MOON} />
			<path className={bem.element('rays')} d='M12 2v2 M12 20v2 M2 12h2 M20 12h2 M4.93 4.93l1.41 1.41 M17.66 17.66l1.41 1.41 M4.93 19.07l1.41-1.41 M17.66 6.34l1.41-1.41' />
		</svg>
	);
}
