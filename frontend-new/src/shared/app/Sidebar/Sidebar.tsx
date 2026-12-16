import React, {useCallback, useState} from 'react';
import {
	FaSignInAlt,
	FaUserCircle,
	FaUserFriends,
	FaCalendar,
	FaSignOutAlt,
	FaUserPlus,
	FaArrowRight,
	FaArrowLeft,
	FaRandom,
	FaTimes,
} from 'react-icons/fa';
import {MdAdminPanelSettings, MdLiveTv, MdSettings} from 'react-icons/md';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import {useGoToRoute} from 'routing/navigation';
import {openModal} from 'reducers/dialogs';
import {logout} from 'actions/auth';

import {getUser} from 'reducers/auth';
import {
	ROUTE_CALENDAR,
	ROUTE_RANDOMIZER,
	ROUTE_ROOT,
	ROUTE_SETTINGS,
	ROUTE_UNWATCHED,
	ROUTE_USER,
} from 'routing/paths';
import LoginForm from '../../../modals/LoginForm';
import RegisterForm from '../../../modals/RegisterForm';
import './sidebar.scss';

interface ISidebarAction {
	key: string;
	title: string;
	icon: React.ReactNode;
	onClick?: () => void;
	href?: string;
	accent?: boolean;
	external?: boolean;
}

const DJANGO_ADMIN_URL = 'https://django-admin.your-interests.ru/admin/';

interface SidebarProps {
	isMobile: boolean,
	sidebarIsOpen: boolean,
	onClose: () => void,
}

export function Sidebar({isMobile, sidebarIsOpen, onClose}: SidebarProps) {
	const bem = useBem('sidebar');
	const dispatch = useDispatch();
	const goToRoute = useGoToRoute();
	const user = useSelector(getUser);
	const [collapsed, setCollapsed] = useState(() => window.innerWidth < 1100);
	const sidebarIsCollapsed = !isMobile && collapsed;

	const openProfile = useCallback(() => {
		goToRoute(ROUTE_USER, {userId: user?.id});
		onClose();
	}, [onClose, goToRoute, user?.id]);

	const openFriends = useCallback(() => {
		goToRoute(ROUTE_USER, {
			userId: user?.id,
			tab: 'friends',
		}, false, true);
		onClose();
	}, [onClose, goToRoute, user?.id]);

	const openRoute = useCallback((route: string) => {
		goToRoute(route);
		onClose();
	}, [onClose, goToRoute]);

	const logoutAction = useCallback(() => {
		dispatch(logout());
		goToRoute(ROUTE_ROOT);
		onClose();
	}, [onClose, dispatch, goToRoute]);

	const openLogin = useCallback(() => {
		dispatch(openModal(LoginForm));
		onClose();
	}, [onClose, dispatch]);

	const openRegister = useCallback(() => {
		dispatch(openModal(RegisterForm));
		onClose();
	}, [onClose, dispatch]);

	const authenticatedActions: ISidebarAction[] = [
		{key: 'profile', title: 'Профиль', icon: <FaUserCircle />, onClick: openProfile, href: `/user/${user?.id || ''}`},
		{
			key: 'friends',
			title: 'Друзья',
			icon: <FaUserFriends />,
			onClick: openFriends,
			href: `/user/${user?.id || ''}?tab=friends`,
		},
		{key: 'unwatched', title: 'Непросмотренное', icon: <MdLiveTv />, onClick: () => openRoute(ROUTE_UNWATCHED), href: '/unwatched'},
		{key: 'calendar', title: 'Календарь', icon: <FaCalendar />, onClick: () => openRoute(ROUTE_CALENDAR), href: '/calendar'},
		{key: 'randomizer', title: 'Рандомайзер', icon: <FaRandom />, onClick: () => openRoute(ROUTE_RANDOMIZER), href: '/random'},
		...(user?.is_staff ? [{
			key: 'admin',
			title: 'Админка',
			icon: <MdAdminPanelSettings />,
			href: DJANGO_ADMIN_URL,
			external: true,
		}] : []),
		{key: 'settings', title: 'Настройки', icon: <MdSettings />, onClick: () => openRoute(ROUTE_SETTINGS), href: '/settings'},
		{key: 'logout', title: 'Выход', icon: <FaSignOutAlt />, onClick: logoutAction, accent: true},
	];

	const guestActions: ISidebarAction[] = [
		{key: 'login', title: 'Войти', icon: <FaSignInAlt />, onClick: openLogin},
		{key: 'register', title: 'Зарегистрироваться', icon: <FaUserPlus />, onClick: openRegister},
	];

	return (
		<>
			{isMobile && sidebarIsOpen && (
				<button
					type='button'
					className={bem.element('overlay')}
					onClick={onClose}
					aria-label='Закрыть боковое меню'
				/>
			)}

			<aside
				id='main-sidebar'
				inert={!sidebarIsOpen}
				className={bem.block({collapsed: sidebarIsCollapsed, open: sidebarIsOpen, mobile: isMobile})}
			>
				<div className={bem.element('panel')}>
					<nav className={bem.element('menu')} aria-label='Основная навигация'>
						{(user ? authenticatedActions : guestActions).map(action => {
							if (action.href) {
								return (
									<a
										key={action.key}
										href={action.href}
										className={bem.element('item', {accent: action.accent})}
										target={action.external ? '_blank' : undefined}
										rel={action.external ? 'noreferrer' : undefined}
										onClick={(e) => {
											if (!action.onClick || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
												return;
											}
											e.preventDefault();
											action.onClick?.();
										}}
										title={sidebarIsCollapsed ? action.title : undefined}
									>
										<span className={bem.element('item-icon')}>{action.icon}</span>
										<span className={bem.element('item-title')}>{action.title}</span>
									</a>
								);
							}

							return (
								<button
									type='button'
									key={action.key}
									className={bem.element('item', {accent: action.accent})}
									onClick={action.onClick}
									title={sidebarIsCollapsed ? action.title : undefined}
								>
									<span className={bem.element('item-icon')}>{action.icon}</span>
									<span className={bem.element('item-title')}>{action.title}</span>
								</button>
							);
						})}
					</nav>

					<div className={bem.element('footer')}>
						<button
							type='button'
							className={bem.element('collapse')}
							onClick={isMobile ? onClose : () => setCollapsed(!collapsed)}
							title={isMobile ? 'Закрыть меню' : (sidebarIsCollapsed ? 'Развернуть' : 'Свернуть')}
						>
							<span className={bem.element('item-icon')}>
								{isMobile ? <FaTimes /> : (sidebarIsCollapsed ? <FaArrowRight /> : <FaArrowLeft />)}
							</span>
							<span className={bem.element('item-title')}>
								{isMobile ? 'Закрыть меню' : (sidebarIsCollapsed ? 'Развернуть' : 'Свернуть')}
							</span>
						</button>
					</div>
				</div>
			</aside>
		</>
	);
}

export default Sidebar;
