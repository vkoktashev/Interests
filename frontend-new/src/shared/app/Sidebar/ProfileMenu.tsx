import {useState} from 'react';
import {LuMenu} from 'react-icons/lu';
import {useBem, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import useMobileNavigation from '../useMobileNavigation';
import Modal from 'ui/Modal/Modal';
import AccountLinks from './AccountLinks';
import './sidebar.scss';

export default function ProfileMenu() {
	const bem = useBem('profile-menu');
	const user = useSelector(getUser);
	const [isOpen, setIsOpen] = useState(false);
	const mobile = useMobileNavigation();
	if (!mobile || !user) {
		return null;
	}

	const close = () => setIsOpen(false);
	return (
		<div className={bem.block()}>
			<button
				type='button'
				aria-label='Меню профиля'
				aria-haspopup='dialog'
				onClick={() => setIsOpen(true)}
			>
				<LuMenu />
			</button>
			<Modal
				isOpen={isOpen}
				onClose={close}
				variant='sheet'
				title='Меню профиля'
				closeLabel='Закрыть меню'
			>
				<nav className={bem.element('links')} aria-label='Действия профиля'>
					<AccountLinks user={user} onClose={close} />
				</nav>
			</Modal>
		</div>
	);
}
