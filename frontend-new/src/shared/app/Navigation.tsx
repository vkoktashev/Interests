import {useCallback, useEffect, useState} from 'react';
import type {RefObject} from 'react';
import {useLocation} from 'react-router';

import Navbar from './Navbar';
import Sidebar from './Sidebar';

const compact = window.matchMedia('(max-width: 640px)');

export default function Navigation({scrollRef}: {scrollRef: RefObject<HTMLDivElement | null>}) {
	const [isMobile, setMobile] = useState(compact.matches);
	const [desktopOpen, setDesktopOpen] = useState(true);
	const [mobileOpen, setMobileOpen] = useState(false);
	const {pathname} = useLocation();
	const closeMobileMenu = useCallback(() => setMobileOpen(false), []);

	useEffect(() => {
		const onChange = () => {
			setMobile(compact.matches);
			setMobileOpen(false);
		};
		compact.addEventListener('change', onChange);
		return () => compact.removeEventListener('change', onChange);
	}, []);

	useEffect(() => {
		setMobileOpen(false);
	}, [pathname]);

	useEffect(() => {
		if (!mobileOpen) {
			return;
		}
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape' && !event.defaultPrevented) {
				setMobileOpen(false);
			}
		};
		document.addEventListener('keydown', onKeyDown);
		return () => document.removeEventListener('keydown', onKeyDown);
	}, [mobileOpen]);

	const open = isMobile ? mobileOpen : desktopOpen;
	const setOpen = isMobile ? setMobileOpen : setDesktopOpen;

	return (
		<>
			<Navbar
				scrollRef={scrollRef}
				isMobile={isMobile}
				menuOpen={open}
				onToggleMenu={() => setOpen(!open)}
				onDismissMenu={closeMobileMenu}
			/>
			<Sidebar isMobile={isMobile} sidebarIsOpen={open} onClose={closeMobileMenu} />
		</>
	);
}
