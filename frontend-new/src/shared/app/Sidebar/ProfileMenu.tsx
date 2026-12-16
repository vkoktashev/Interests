import {useRef} from 'react';
import {LuMenu, LuX} from 'react-icons/lu';
import {useBem, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import useMobileNavigation from '../useMobileNavigation';
import AccountLinks from './AccountLinks';
import './sidebar.scss';

export default function ProfileMenu() {
	const bem = useBem('profile-menu');
	const user = useSelector(getUser);
	const dialog = useRef<HTMLDialogElement>(null);
	const mobile = useMobileNavigation();
	if (!mobile || !user) {
		return null;
	}

	const close = () => dialog.current?.close();
	return (
		<div className={bem.block()}>
			<button
				type='button'
				aria-label='Меню профиля'
				aria-haspopup='dialog'
				onClick={() => dialog.current?.showModal()}
			>
				<LuMenu />
			</button>
			<dialog
				ref={dialog}
				className={bem.element('sheet')}
				aria-label='Меню профиля'
				closedby='any'
			>
				<header>
					<strong>Меню профиля</strong>
					<button type='button' aria-label='Закрыть меню' onClick={close}><LuX /></button>
				</header>
				<nav aria-label='Действия профиля'>
					<AccountLinks user={user} onClose={close} />
				</nav>
			</dialog>
		</div>
	);
}
