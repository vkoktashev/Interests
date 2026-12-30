import {useEffect, useState} from 'react';
import type {RefObject} from 'react';

import {useNavigationCountsSubscription} from 'api/discoveryApi';
import {useSelector} from 'application/hooks';
import {getInitialization} from 'reducers/auth';

import MobileNavigation from './MobileNavigation';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import useMobileNavigation from './useMobileNavigation';

export default function Navigation({scrollRef}: {scrollRef: RefObject<HTMLDivElement | null>}) {
	const isMobile = useMobileNavigation();
	const [open, setOpen] = useState(true);

	const ready = useSelector(getInitialization) === 'ready';
	const [visible, setVisible] = useState(!document.hidden);
	const {refetch} = useNavigationCountsSubscription(undefined, {
		skip: !ready,
		pollingInterval: visible ? 120000 : 0,
	});
	useEffect(() => {
		const onVisibilityChange = () => {
			setVisible(!document.hidden);
			if (ready && !document.hidden) refetch();
		};
		document.addEventListener('visibilitychange', onVisibilityChange);
		return () => document.removeEventListener('visibilitychange', onVisibilityChange);
	}, [ready, refetch]);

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
