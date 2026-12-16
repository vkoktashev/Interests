import {useState} from 'react';

import {useBem, useDispatch} from 'application/hooks';
import {openModal} from 'reducers/dialogs';
import Modal, {type IModalProps} from 'ui/Modal/Modal';
import Pagination from 'ui/Pagination/Pagination';

import MovieReview, {type MovieReviewInfo} from './MovieReview';

const PREVIEW_COUNT = 3;
const PAGE_SIZE = 3;

interface ReviewsModalProps extends IModalProps {
	items: MovieReviewInfo[],
}

function ReviewsModal({items, ...props}: ReviewsModalProps) {
	const bem = useBem('movie-reviews-modal');
	const [page, setPage] = useState(1);
	const offset = (page - 1) * PAGE_SIZE;

	return (
		<Modal
			{...props}
			className={bem.block()}
		>
			<Pagination
				list={{
					page,
					total: items.length,
					pageSize: PAGE_SIZE,
				}}
				aroundCount={2}
				onChange={setPage}
			/>
			<ul>
				{items.slice(offset, offset + PAGE_SIZE)
					.map(info => (
						<MovieReview
							key={info.user.id}
							info={info}
							onClose={props.onClose}
						/>
					))}
			</ul>
		</Modal>
	);
}

interface MovieReviewsProps {
	items: MovieReviewInfo[],
	category: string,
}

export default function MovieReviews({items, category}: MovieReviewsProps) {
	const dispatch = useDispatch();
	const bem = useBem('movie-reviews');

	function showReviews(info?: MovieReviewInfo) {
		dispatch(openModal(ReviewsModal, {
			items: info ? [info] : items,
			title: info ? 'Отзыв о фильме' : `Оценки и отзывы · ${category}`,
		}));
	}

	return (
		<div className={bem.block()}>
			<ul>
				{items.slice(0, PREVIEW_COUNT)
					.map(info => (
						<MovieReview
							key={info.user.id}
							info={info}
							onRead={() => showReviews(info)}
						/>
					))}
			</ul>
			{items.length > PREVIEW_COUNT && (
				<button
					type='button'
					className={bem.element('all')}
					aria-haspopup='dialog'
					onClick={() => showReviews()}
				>
					Все оценки и отзывы ({items.length})
				</button>
			)}
		</div>
	);
}
