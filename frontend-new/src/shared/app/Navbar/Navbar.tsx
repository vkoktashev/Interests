import type {RefObject} from 'react';
import {LuLogIn, LuMenu, LuMoon, LuSun, LuX} from 'react-icons/lu';
import {Link} from 'react-router';

import {useBem, useDispatch, useSelector} from 'application/hooks';
import {toggleTheme, useTheme} from 'application/theme';
import {getUser} from 'reducers/auth';
import {openModal} from 'reducers/dialogs';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_ROOT, ROUTE_USER, routePaths} from 'routing/paths';
import LoginForm from '../../../modals/LoginForm';
import {getDefaultAvatarUrl} from '../../avatar';
import SearchInput from './views/SearchInput';
import useHideOnScroll from './useHideOnScroll';
import './navbar.scss';

interface NavbarProps {
	scrollRef: RefObject<HTMLElement | null>,
	isMobile: boolean,
	menuOpen: boolean,
	onToggleMenu: () => void,
	onDismissMenu: () => void,
}

export function Navbar({scrollRef, isMobile, menuOpen, onToggleMenu, onDismissMenu}: NavbarProps) {
	const bem = useBem('navbar');
	const dispatch = useDispatch();
	const user = useSelector(getUser);
	const dark = useTheme() === 'dark';
	const themeAction = dark ? 'Включить светлую тему' : 'Включить тёмную тему';
	const hidden = useHideOnScroll(scrollRef, isMobile && !menuOpen);

	return (
		<header className={bem.block({mobile: isMobile, hidden})}>
			<div className={bem.element('start')}>
				<button
					type='button'
					className={bem.element('icon')}
					aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
					aria-expanded={menuOpen}
					aria-controls='main-sidebar'
					onClick={onToggleMenu}
				>
					{isMobile && menuOpen ? <LuX /> : <LuMenu />}
				</button>
				<Link to={routePaths[ROUTE_ROOT]} className={bem.element('brand')} onClick={onDismissMenu}>
					Interests
				</Link>
			</div>
			<div className={bem.element('search')} onClickCapture={isMobile && menuOpen ? onDismissMenu : undefined}>
				<SearchInput key={isMobile ? 'mobile' : 'desktop'} isMobile={isMobile} />
			</div>
			<div className={bem.element('actions')}>
				<button
					type='button'
					className={bem.element('icon')}
					aria-label={themeAction}
					title={themeAction}
					onClick={toggleTheme}
				>
					{dark ? <LuSun /> : <LuMoon />}
				</button>
				{user ? (
					<Link
						to={getRouteHref(ROUTE_USER, {userId: user.id}) ?? routePaths[ROUTE_ROOT]}
						className={bem.element('account')}
						aria-label={`Профиль ${user.username}`}
						onClick={onDismissMenu}
					>
						<img src={getDefaultAvatarUrl(user.username, user.gender)} alt='' />
						<span>{user.username}</span>
					</Link>
				) : (
					<button
						type='button'
						className={bem.element('login')}
						onClick={() => {
							onDismissMenu();
							dispatch(openModal(LoginForm, {}));
						}}
					>
						<LuLogIn aria-hidden='true' />
						{__('Войти')}
					</button>
				)}
			</div>
		</header>
	);
}

export default Navbar;
