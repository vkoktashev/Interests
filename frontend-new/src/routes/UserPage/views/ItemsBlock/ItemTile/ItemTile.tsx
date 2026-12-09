import {useState} from 'react';
import {LuImageOff} from 'react-icons/lu';

import {useBem, useDispatch} from 'application/hooks';
import {openModal} from 'reducers/dialogs';
import Modal from 'ui/Modal/Modal';

import StatusBadge from '../../../../../shared/StatusBadge';
import {getGameReleaseStatusBadge} from '../../../../../shared/mediaStatus';
import {formatScore, formatSpentTime} from '../itemData';
import './item-tile.scss';

import type {IItemData} from '../itemData';
import type {IModalProps} from 'ui/Modal/Modal';

interface IItemTileProps {
	data: IItemData,
	activeStatus?: string,
}

function ItemReviewModal({review, ...modalProps}: IModalProps & {review: string}) {
	const bem = useBem('item-tile');
	return (
		<Modal
			{...modalProps}
			className={bem.element('review-dialog')}
		>
			<p className={bem.element('review-content')}>{review}</p>
		</Modal>
	);
}

export default function ItemTile({data, activeStatus}: IItemTileProps) {
	const bem = useBem('item-tile');
	const dispatch = useDispatch();
	const [failedPoster, setFailedPoster] = useState<string>();
	const title = data.name || 'Без названия';
	const poster = data.poster;
	const hasPoster = poster && poster !== failedPoster;
	const review = data.review?.trim();
	const releaseStatus = getGameReleaseStatusBadge(data.game_status);
	const progress = data.progress ? `Серии ${data.progress}` : null;
	const playTime = !progress && Number(data.spent_time) > 0 ? `${formatSpentTime(data.spent_time)} ч` : null;
	const detail = progress || playTime;

	return (
		<li className={bem.block()}>
			<div className={bem.element('cover')}>
				{hasPoster
					? (
						<img
							className={bem.element('poster')}
							src={poster}
							alt=''
							loading='lazy'
							decoding='async'
							onError={() => setFailedPoster(poster)}
						/>
					)
					: (
						<LuImageOff
							className={bem.element('placeholder')}
							aria-hidden='true'
						/>
					)}
				{Number(data.score) > 0 && <span className={bem.element('score')}>{formatScore(data.score)}</span>}
				{(data.status || detail || releaseStatus) && (
					<div className={bem.element('cover-details')}>
						{data.status && <span className={bem.element('chip', {active: data.status === activeStatus})}>{data.status}</span>}
						{detail && <span className={bem.element('chip')}>{detail}</span>}
						{releaseStatus && (
							<StatusBadge
								className={bem.element('release-chip')}
								label={releaseStatus.label}
								tone={releaseStatus.tone}
								size='sm'
							/>
						)}
					</div>
				)}
			</div>
			<div className={bem.element('caption')}>
				<a
					className={bem.element('link')}
					href={data.link || '#'}
					title={title}
				>
					<span className={bem.element('title')}>{title}</span>
				</a>
				{review && (
					<button
						type='button'
						className={bem.element('review-button')}
						aria-haspopup='dialog'
						aria-label={`Отзыв о «${title}»`}
						onClick={() => dispatch(openModal(ItemReviewModal, {
							title: `Отзыв о «${title}»`,
							review,
						}))}
					>
						Отзыв
					</button>
				)}
			</div>
		</li>
	);
}
