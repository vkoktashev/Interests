import {LuLogIn, LuMenu} from 'react-icons/lu';
import {Link} from 'react-router';

import {useBem, useDispatch, useSelector} from 'application/hooks';
import {toggleTheme, useTheme} from 'application/theme';
import ThemeIcon from '../ThemeIcon';
import {getUser} from 'reducers/auth';
import {openModal} from 'reducers/dialogs';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_ROOT, ROUTE_USER, routePaths} from 'routing/paths';
import LoginForm from '../../../modals/LoginForm';
import {getDefaultAvatarUrl} from '../../avatar';
import SearchInput from './views/SearchInput';
import './navbar.scss';

interface NavbarProps {
	menuOpen: boolean,
	onToggleMenu: () => void,
}

export function Navbar({menuOpen, onToggleMenu}: NavbarProps) {
	const bem = useBem('navbar');
	const dispatch = useDispatch();
	const user = useSelector(getUser);
	const dark = useTheme() === 'dark';
	const themeAction = dark ? 'Включить светлую тему' : 'Включить тёмную тему';

	return (
		<header className={bem.block()}>
			<div className={bem.element('start')}>
				<button
					type='button'
					className={bem.element('icon')}
					aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
					aria-expanded={menuOpen}
					aria-controls='main-sidebar'
					onClick={onToggleMenu}
				>
					<LuMenu />
				</button>
				<Link to={routePaths[ROUTE_ROOT]} className={bem.element('brand')}>
					Interests
				</Link>
			</div>
			<div className={bem.element('search')}>
				<SearchInput isMobile={false} />
			</div>
			<div className={bem.element('actions')}>
				<button
					type='button'
					className={bem.element('icon')}
					aria-label={themeAction}
					title={themeAction}
					onClick={toggleTheme}
				>
					<ThemeIcon dark={dark} />
				</button>
				{user ? (
					<Link
						to={getRouteHref(ROUTE_USER, {userId: user.id}) ?? routePaths[ROUTE_ROOT]}
						className={bem.element('account')}
						aria-label={`Профиль ${user.username}`}
					>
						<img src={getDefaultAvatarUrl(user.username, user.gender)} alt='' />
						<span>{user.username}</span>
					</Link>
				) : (
					<button
						type='button'
						className={bem.element('login')}
						onClick={() => dispatch(openModal(LoginForm))}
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
