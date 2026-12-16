import {useSyncExternalStore} from 'react';

const compact = window.matchMedia('(max-width: 640px)');

function subscribe(onChange: () => void) {
	compact.addEventListener('change', onChange);
	return () => compact.removeEventListener('change', onChange);
}

export default function useMobileNavigation() {
	return useSyncExternalStore(subscribe, () => compact.matches);
}
