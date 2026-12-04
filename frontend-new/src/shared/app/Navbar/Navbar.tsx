import React, {FormEvent, useCallback, useMemo, useState} from 'react';
import { FaBars, FaUserCircle, FaSignInAlt, FaSearch, FaTimes, FaMoon, FaSun } from 'react-icons/fa';

import useWindowDimensions from '../../../hooks/useWindowDimensions';
import SearchInput from './views/SearchInput';

import {useBem, useDispatch, useSelector} from 'application/hooks';
import {toggleTheme, useTheme} from 'application/theme';
import {getUser} from 'reducers/auth';
import {useGoToRoute} from 'routing/navigation';
import {openModal} from 'reducers/dialogs';
import {Button} from 'ui/form';
import LoginForm from '../../../modals/LoginForm';
import {ROUTE_ROOT, ROUTE_SEARCH, ROUTE_USER} from 'routing/paths';
import {toggleSidebar} from 'reducers/ui';
import './navbar.scss';

const MOBILE_BREAKPOINT = 600;

export function Navbar(props: any) {
	const dispatch = useDispatch();
	const goToRoute = useGoToRoute();
	const bem = useBem('navbar');
	const { width } = useWindowDimensions();
	const user = useSelector(getUser);
	const theme = useTheme();
	const themeAction = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
	const [isMobileSearchOpen, setMobileSearchOpen] = useState(false);
	const isMobile = useMemo(() => width <= MOBILE_BREAKPOINT, [width]);

	const toggleSidebarAction = useCallback(() => {
		dispatch(toggleSidebar());
	}, [dispatch]);

	const openLogin = useCallback(() => {
		dispatch(openModal(LoginForm, {}));
	}, [dispatch]);

	const closeOnMobile = useCallback(() => {
		if (isMobile) {
			setMobileSearchOpen(false);
		}
	}, [isMobile]);

	const toggleMobileSearch = useCallback(() => {
		if (!isMobile) {
			return;
		}
		setMobileSearchOpen(prev => !prev);
	}, [isMobile]);

	const onSearchSubmit = useCallback((event: FormEvent, value: string) => {
		event.preventDefault();
		closeOnMobile();
		goToRoute(ROUTE_SEARCH, {
			query: value,
		}, false, true);
	}, [closeOnMobile, goToRoute]);

	const onUserClick = useCallback(() => {
		goToRoute(ROUTE_USER, {
			userId: user?.id,
		});
		closeOnMobile();
	}, [closeOnMobile, goToRoute, user?.id]);

	const onTitleClick = useCallback(() => {
		goToRoute(ROUTE_ROOT);
		closeOnMobile();
	}, [closeOnMobile, goToRoute]);

	return (
		<div className={bem(bem.block(), props.className)}>
			<div className={bem.element('left')}>
				<button type='button' onClick={toggleSidebarAction} className={bem.element('sidebar-button')}>
					<FaBars />
				</button>
				<button
					type='button'
					onClick={onTitleClick}
					className={bem.element('title', {mobileHidden: isMobile && isMobileSearchOpen})}
				>
					Interests
				</button>
			</div>

			<div className={bem.element('center', {mobileHidden: isMobile && !isMobileSearchOpen})}>
				<SearchInput
					onSubmit={onSearchSubmit}
					autoFocus={isMobile && isMobileSearchOpen}
					className={bem.element('search-input')}
				/>
			</div>

			<div className={bem.element('right')}>
				<button
					type='button'
					className={bem.element('theme-toggle')}
					aria-label={themeAction}
					title={themeAction}
					onClick={toggleTheme}
				>
					{theme === 'dark' ? <FaSun aria-hidden='true' /> : <FaMoon aria-hidden='true' />}
				</button>

				{isMobile && (
					<button type='button' onClick={toggleMobileSearch} className={bem.element('search-toggle')}>
						{isMobileSearchOpen ? <FaTimes /> : <FaSearch />}
					</button>
				)}

				{user && !isMobile && (
					<button type='button' onClick={onUserClick} className={bem.element('user-button')}>
						<FaUserCircle /> {user?.username}
					</button>
				)}

				{!user && !isMobile && (
					<Button
						type='button'
						onClick={openLogin}
						className={bem.element('login-button')}
					>
						<FaSignInAlt /> {__('Войти')}
					</Button>
				)}
			</div>
		</div>
	);
}

export default Navbar;
