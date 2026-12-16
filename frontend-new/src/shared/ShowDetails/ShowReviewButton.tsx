import {useState} from 'react';
import {LuMessageSquarePlus, LuMessageSquareText} from 'react-icons/lu';

import {useBem, useDispatch} from 'application/hooks';
import useUnsavedChanges from 'hooks/useUnsavedChanges';
import {openModal} from 'reducers/dialogs';
import Modal, {type IModalProps} from 'ui/Modal/Modal';
import {Button, TextField} from 'ui/form';

import './show-review-button.scss';

interface ReviewProps {
	episode?: boolean,
	review: string,
	onSave: (text: string) => Promise<void>,
}

interface ReviewButtonProps extends ReviewProps {
	name: string,
	disabled: boolean,
	userWatchedShow: boolean,
}

function ReviewModal({episode, review, onSave, onClose, ...props}: ReviewProps & IModalProps) {
	const bem = useBem('show-review-modal');
	const [draft, setDraft] = useState(review);
	const [saving, setSaving] = useState(false);
	const [failed, setFailed] = useState(false);
	const changed = draft.trim() !== review.trim();
	useUnsavedChanges(changed && !props.isClosing);

	function close() {
		if (!saving && (!changed || window.confirm('Закрыть отзыв без сохранения изменений?'))) {
			onClose();
		}
	}

	async function save() {
		setSaving(true);
		setFailed(false);
		try {
			await onSave(draft.trim());
			onClose();
		} catch {
			setFailed(true);
			setSaving(false);
		}
	}

	return (
		<Modal {...props}
			className={bem.block()}
			onClose={close}>
			<TextField
				value={draft}
				onChange={setDraft}
				disabled={saving}
				inputProps={{
					'aria-label': episode ? 'Мой отзыв о серии' : 'Мой отзыв о сезоне',
					autoFocus: true,
				}}
				placeholder={episode ? 'Что вам запомнилось в этой серии?' : 'Что вам запомнилось в этом сезоне?'}
			/>
			{failed && <p role='alert'>Не удалось сохранить отзыв. Попробуйте ещё раз.</p>}
			<div className={bem.element('actions')}>
				<Button color='secondary'
					disabled={saving}
					onClick={close}>Отмена</Button>
				<Button disabled={!changed || saving}
					onClick={save}>{draft.trim() || !review.trim() ? 'Сохранить' : 'Удалить отзыв'}</Button>
			</div>
		</Modal>
	);
}

export default function ShowReviewButton({
	name,
	episode,
	review,
	onSave,
	disabled,
	userWatchedShow,
}: ReviewButtonProps) {
	const bem = useBem('show-review-button');
	const dispatch = useDispatch();
	const filled = Boolean(review.trim());
	const label = filled ? 'Открыть отзыв' : 'Написать отзыв';

	return (
		<button
			type='button'
			className={bem.block({filled})}
			aria-label={`${label} · ${name}`}
			aria-haspopup='dialog'
			title={userWatchedShow ? label : 'Выберите статус сериала, чтобы написать отзыв'}
			disabled={disabled || !userWatchedShow}
			onClick={() => dispatch(openModal(ReviewModal, {
				title: `Мой отзыв · ${name}`,
				review,
				episode,
				onSave,
			}))}
		>
			{filled ? <LuMessageSquareText aria-hidden /> : <LuMessageSquarePlus aria-hidden />}
		</button>
	);
}
