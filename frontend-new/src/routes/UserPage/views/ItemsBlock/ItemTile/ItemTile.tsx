import {LuMessageSquareText} from 'react-icons/lu';

import {useBem, useDispatch} from 'application/hooks';
import {openModal} from 'reducers/dialogs';
import MediaTile from 'shared/MediaTile/MediaTile';
import {formatTileDetail, formatTileScore} from 'shared/mediaProgress';
import Modal from 'ui/Modal/Modal';

import {getGameReleaseStatusBadge} from '../../../../../shared/mediaStatus';
import './item-tile.scss';

import type {IItemData} from '../itemData';
import type {IModalProps} from 'ui/Modal/Modal';

interface IItemTileProps {
	data: IItemData,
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

export default function ItemTile({data}: IItemTileProps) {
	const bem = useBem('item-tile');
	const dispatch = useDispatch();
	const title = data.name || 'Без названия';
	const review = data.review?.trim();

	return (
		<MediaTile
			title={title}
			poster={data.poster}
			href={data.link}
			score={formatTileScore(data.score)}
			status={data.status}
			detail={formatTileDetail(data.progress, data.spent_time)}
			releaseStatus={getGameReleaseStatusBadge(data.game_status)}
			coverAction={review && (
				<button
					type='button'
					className={bem.element('review-button')}
					aria-haspopup='dialog'
					aria-label={`Отзыв о «${title}»`}
					title='Отзыв'
					onClick={() => dispatch(openModal(ItemReviewModal, {
						title: `Отзыв о «${title}»`,
						review,
					}))}
				>
					<LuMessageSquareText aria-hidden='true' />
				</button>
			)}
		/>
	);
}
