import {useState} from 'react';
import type {RefObject} from 'react';

import MobileNavigation from './MobileNavigation';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import useMobileNavigation from './useMobileNavigation';

export default function Navigation({scrollRef}: {scrollRef: RefObject<HTMLDivElement | null>}) {
	const isMobile = useMobileNavigation();
	const [open, setOpen] = useState(true);

	if (isMobile) {
		return <MobileNavigation scrollRef={scrollRef} />;
	}

	return (
		<>
			<Navbar menuOpen={open} onToggleMenu={() => setOpen(!open)} />
			<Sidebar open={open} />
		</>
	);
}
