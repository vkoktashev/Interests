import type {RefObject} from 'react';
import {createPortal} from 'react-dom';
import type {IconType} from 'react-icons';
import {LuCalendarDays, LuCircleUserRound, LuHouse, LuLogIn, LuTvMinimal} from 'react-icons/lu';
import {Link, useLocation} from 'react-router';

import {useBem, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {openModal} from 'reducers/dialogs';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_CALENDAR, ROUTE_ROOT, ROUTE_SEARCH, ROUTE_UNWATCHED, ROUTE_USER, routePaths} from 'routing/paths';
import LoginForm from '../../modals/LoginForm';
import SearchInput from './Navbar/views/SearchInput';
import NavigationCount from './NavigationCount';
import useHideOnScroll from './useHideOnScroll';
import './mobile-navigation.scss';

export default function MobileNavigation({scrollRef}: {scrollRef: RefObject<HTMLDivElement | null>}) {
	const bem = useBem('mobile-navigation');
	const user = useSelector(getUser);
	const dispatch = useDispatch();
	const {pathname} = useLocation();
	const hidden = useHideOnScroll(scrollRef);
	const profile = user && getRouteHref(ROUTE_USER, {userId: user.id});

	const link = (to: string, Icon: IconType, label: string) => (
		<Link
			to={to}
			className={bem.element('item')}
			aria-current={pathname === to ? 'page' : undefined}
			onClick={event => {
				if (pathname === to && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
					event.preventDefault();
					scrollRef.current?.scrollTo({top: 0});
				}
			}}
		>
			<span className={bem.element('icon')}>
				<Icon aria-hidden />
				{to === routePaths[ROUTE_UNWATCHED] && <NavigationCount kind='unwatched' className={bem.element('count')} compact />}
				{to === routePaths[ROUTE_CALENDAR] && <NavigationCount kind='calendar' className={bem.element('count')} compact />}
			</span>
			{label}
		</Link>
	);

	// Keep the fixed bar outside the scrolling layout, but inside the app's modal boundary.
	return createPortal(
		<nav className={bem.block({hidden})} aria-label='Основная навигация'>
			{link(routePaths[ROUTE_ROOT], LuHouse, 'Главная')}
			{user && link(routePaths[ROUTE_UNWATCHED], LuTvMinimal, 'Серии')}
			<SearchInput isMobile triggerClassName={bem.element('item')} active={pathname === routePaths[ROUTE_SEARCH]} />
			{link(routePaths[ROUTE_CALENDAR], LuCalendarDays, 'Календарь')}
			{profile ? link(profile, LuCircleUserRound, 'Профиль') : (
				<button type='button' className={bem.element('item')} onClick={() => dispatch(openModal(LoginForm))}>
					<LuLogIn aria-hidden />
					Войти
				</button>
			)}
		</nav>,
		document.getElementById('root'),
	);
}
