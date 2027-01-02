import {LuLogOut, LuSettings, LuShieldCheck, LuShuffle, LuUsers} from 'react-icons/lu';
import {Link, useLocation} from 'react-router';

import {logout} from 'actions/auth';
import {useBem, useDispatch} from 'application/hooks';
import {toggleTheme, useTheme} from 'application/theme';
import ThemeIcon from '../ThemeIcon';
import type {IAuthUser} from 'reducers/auth';
import {getRouteHref, useGoToRoute} from 'routing/navigation';
import {ROUTE_RANDOMIZER, ROUTE_ROOT, ROUTE_SETTINGS, ROUTE_USER, routePaths} from 'routing/paths';

import NavigationCount from '../NavigationCount';

const DJANGO_ADMIN_URL = 'https://django-admin.your-interests.ru/admin/';

export default function AccountLinks({user, onClose, collapsed}: {user: IAuthUser, onClose?: () => void, collapsed?: boolean}) {
	const bem = useBem('sidebar');
	const dispatch = useDispatch();
	const goToRoute = useGoToRoute();
	const {pathname, search} = useLocation();
	const profile = getRouteHref(ROUTE_USER, {userId: user.id});
	const friends = pathname === profile && new URLSearchParams(search).get('tab') === 'friends';
	const dark = useTheme() === 'dark';

	return (
		<>
			<Link to={`${profile}?tab=friends`} title='Друзья' aria-current={friends ? 'page' : undefined} onClick={onClose}>
				<LuUsers /><span>Друзья</span>
				<NavigationCount kind='friends' className={bem.element('count')} compact={collapsed} />
			</Link>
			<Link to={routePaths[ROUTE_RANDOMIZER]} title='Рандомайзер' aria-current={pathname === routePaths[ROUTE_RANDOMIZER] ? 'page' : undefined} onClick={onClose}>
				<LuShuffle /><span>Рандомайзер</span>
			</Link>
			<div className={bem.element('bottom')}>
				{onClose && (
					<button type='button' onClick={toggleTheme}>
						<ThemeIcon dark={dark} /><span>{dark ? 'Светлая тема' : 'Тёмная тема'}</span>
					</button>
				)}
				<Link to={routePaths[ROUTE_SETTINGS]} title='Настройки' aria-current={pathname === routePaths[ROUTE_SETTINGS] ? 'page' : undefined} onClick={onClose}>
					<LuSettings /><span>Настройки</span>
				</Link>
				{user.is_staff && (
					<a href={DJANGO_ADMIN_URL} target='_blank' rel='noreferrer' title='Админка' onClick={onClose}>
						<LuShieldCheck /><span>Админка</span>
					</a>
				)}
				<button
					type='button'
					title='Выход'
					className={bem.element('logout')}
					onClick={() => {
						onClose?.();
						dispatch(logout());
						goToRoute(ROUTE_ROOT);
					}}
				>
					<LuLogOut /><span>Выход</span>
				</button>
			</div>
		</>
	);
}
