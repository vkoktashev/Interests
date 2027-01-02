import {FaDiscord, FaTelegramPlane} from 'react-icons/fa';
import {LuArrowUp} from 'react-icons/lu';
import {Link} from 'react-router';

import {useBem, useSelector} from 'application/hooks';
import {toggleTheme, useTheme} from 'application/theme';
import ThemeIcon from '../ThemeIcon';
import {getUser} from 'reducers/auth';
import {routePaths, ROUTE_CALENDAR, ROUTE_FAQ, ROUTE_ROOT, ROUTE_SEARCH, ROUTE_UNWATCHED} from 'routing/paths';
import Icon from 'ui/Icon';
import useMobileNavigation from '../useMobileNavigation';
import './footer.scss';

const links = [
	{route: ROUTE_SEARCH, label: 'Поиск'},
	{route: ROUTE_CALENDAR, label: 'Календарь'},
	{route: ROUTE_UNWATCHED, label: 'Непросмотренное'},
	{route: ROUTE_FAQ, label: 'FAQ'},
] as const;

interface FooterProps {
	className?: string,
	onScrollTop: () => void,
}

export default function Footer({className, onScrollTop}: FooterProps) {
	const bem = useBem('footer');
	const user = useSelector(getUser);
	const mobile = useMobileNavigation();
	const dark = useTheme() === 'dark';
	const themeLabel = dark ? 'Включить светлую тему' : 'Включить тёмную тему';

	return (
		<footer className={bem(bem.block(), className)}>
			<div className={bem.element('body')}>
				<div className={bem.element('main')}>
					<Link className={bem.element('brand')} to={routePaths[ROUTE_ROOT]}>Interests</Link>
					<nav className={bem.element('links')} aria-label='Разделы сайта'>
						{links.map(({route, label}) => (
							<Link key={route} to={routePaths[route]}>{label}</Link>
						))}
					</nav>
					<div className={bem.element('actions')}>
						<a href='https://t.me/interests_news' target='_blank' rel='noreferrer' title='Telegram' aria-label='Telegram'>
							<FaTelegramPlane aria-hidden />
						</a>
						<a href='https://discord.gg/wXkUF5tKee' target='_blank' rel='noreferrer' title='Discord' aria-label='Discord'>
							<FaDiscord aria-hidden />
						</a>
						{mobile && !user && (
							<button type='button' onClick={toggleTheme} title={themeLabel} aria-label={themeLabel}>
								<ThemeIcon dark={dark} />
							</button>
						)}
						<button type='button' onClick={onScrollTop} title='Наверх' aria-label='Наверх'>
							<LuArrowUp />
						</button>
					</div>
				</div>
				<div className={bem.element('details')}>
					<div className={bem.element('contact')}>
						<span>© 2020–{new Date().getFullYear()} Interests</span>
						<a href='mailto:info@your-interests.ru'>info@your-interests.ru</a>
					</div>
					<div className={bem.element('creators')}>
						<span>Создатели</span>
						<a href='https://moondela.ru/' target='_blank' rel='noreferrer'>moondela.ru</a>
						<a href='https://redtigerino.ru/' target='_blank' rel='noreferrer'>redtigerino.ru</a>
					</div>
					<div className={bem.element('sources')}>
						<span>Данные</span>
						<a href='https://www.igdb.com/' target='_blank' rel='noreferrer'>IGDB</a>
						<a href='https://www.themoviedb.org/' target='_blank' rel='noreferrer' aria-label='The Movie Database'>
							<Icon name='tmdbLogo' />
						</a>
					</div>
				</div>
			</div>
		</footer>
	);
}
