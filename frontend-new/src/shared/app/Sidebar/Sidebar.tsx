import {useState} from 'react';
import {LuCalendarDays, LuCircleUserRound, LuHouse, LuLogIn, LuPanelLeftClose, LuPanelLeftOpen, LuTvMinimal, LuUserPlus} from 'react-icons/lu';
import {Link, useLocation} from 'react-router';

import {useBem, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {openModal} from 'reducers/dialogs';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_CALENDAR, ROUTE_ROOT, ROUTE_UNWATCHED, ROUTE_USER, routePaths} from 'routing/paths';
import LoginForm from '../../../modals/LoginForm';
import RegisterForm from '../../../modals/RegisterForm';
import NavigationCount from '../NavigationCount';
import AccountLinks from './AccountLinks';
import './sidebar.scss';

export function Sidebar({open}: {open: boolean}) {
	const bem = useBem('sidebar');
	const dispatch = useDispatch();
	const user = useSelector(getUser);
	const {pathname, search} = useLocation();
	const [collapsed, setCollapsed] = useState(() => window.innerWidth < 1100);
	const profile = user && getRouteHref(ROUTE_USER, {userId: user.id});
	const friends = new URLSearchParams(search).get('tab') === 'friends';
	const toggleLabel = collapsed ? 'Развернуть' : 'Свернуть';

	return (
		<aside id='main-sidebar' inert={!open} className={bem.block({open, collapsed})}>
			<nav className={bem.element('panel')} aria-label='Основная навигация'>
				<Link to={routePaths[ROUTE_ROOT]} aria-current={pathname === '/' ? 'page' : undefined} title='Главная'>
					<LuHouse /><span>Главная</span>
				</Link>
				{profile && (
					<>
						<Link to={profile} aria-current={pathname === profile && !friends ? 'page' : undefined} title='Профиль'>
							<LuCircleUserRound /><span>Профиль</span>
						</Link>
						<Link to={routePaths[ROUTE_UNWATCHED]} aria-current={pathname === routePaths[ROUTE_UNWATCHED] ? 'page' : undefined} title='Непросмотренное'>
							<LuTvMinimal /><span>Непросмотренное</span>
							<NavigationCount kind='unwatched' className={bem.element('count')} compact={collapsed} />
						</Link>
					</>
				)}
				<Link to={routePaths[ROUTE_CALENDAR]} aria-current={pathname === routePaths[ROUTE_CALENDAR] ? 'page' : undefined} title='Календарь'>
					<LuCalendarDays /><span>Календарь</span>
					<NavigationCount kind='calendar' className={bem.element('count')} compact={collapsed} />
				</Link>
				{user ? <AccountLinks user={user} collapsed={collapsed} /> : (
					<div className={bem.element('bottom')}>
						<button type='button' title='Войти' onClick={() => dispatch(openModal(LoginForm))}>
							<LuLogIn /><span>Войти</span>
						</button>
						<button type='button' title='Регистрация' onClick={() => dispatch(openModal(RegisterForm))}>
							<LuUserPlus /><span>Регистрация</span>
						</button>
					</div>
				)}
				<button type='button' title={toggleLabel} onClick={() => setCollapsed(!collapsed)}>
					{collapsed ? <LuPanelLeftOpen /> : <LuPanelLeftClose />}<span>{toggleLabel}</span>
				</button>
			</nav>
		</aside>
	);
}

export default Sidebar;
