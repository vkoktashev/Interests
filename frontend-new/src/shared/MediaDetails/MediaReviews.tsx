import {useState} from 'react';

import {useBem, useDispatch} from 'application/hooks';
import {openModal} from 'reducers/dialogs';
import Modal, {type IModalProps} from 'ui/Modal/Modal';
import Pagination from 'ui/Pagination/Pagination';

import CategoriesTab from '../CategoriesTab';
import MediaReview, {type MediaReviewInfo} from './MediaReview';
import './reviews.scss';

const PREVIEW_COUNT = 3;
const PAGE_SIZE = 3;

interface ReviewsModalProps extends IModalProps {
	items: MediaReviewInfo[],
}

function ReviewsModal({items, ...props}: ReviewsModalProps) {
	const bem = useBem('media-reviews-modal');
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
						<MediaReview
							key={info.user.id}
							info={info}
							onClose={props.onClose}
						/>
					))}
			</ul>
		</Modal>
	);
}

interface MediaReviewsProps {
	items: MediaReviewInfo[],
	category: string,
	title: string,
}

function ReviewsList({items, category, title}: MediaReviewsProps) {
	const dispatch = useDispatch();
	const bem = useBem('media-reviews');

	function showReviews(info?: MediaReviewInfo) {
		dispatch(openModal(ReviewsModal, {
			items: info ? [info] : items,
			title: info ? title : `Оценки и отзывы · ${category}`,
		}));
	}

	return (
		<div className={bem.block()}>
			<ul>
				{items.slice(0, PREVIEW_COUNT)
					.map(info => (
						<MediaReview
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

const reviewLabels = {
	season: {
		title: 'Отзыв о сезоне',
		empty: 'Друзья пока не оценили этот сезон.',
	},
	episode: {
		title: 'Отзыв о серии',
		empty: 'Друзья пока не отметили эту серию.',
	},
	movie: {
		title: 'Отзыв о фильме',
		empty: 'Друзья пока не смотрели этот фильм.',
	},
	show: {
		title: 'Отзыв о сериале',
		empty: 'Друзья пока не смотрели этот сериал.',
	},
	game: {
		title: 'Отзыв об игре',
		empty: 'Друзья пока не играли в эту игру.',
	},
};

interface ReviewTabsProps {
	friends?: MediaReviewInfo[],
	users?: MediaReviewInfo[],
	mediaType?: keyof typeof reviewLabels,
}

export default function MediaReviews({friends, users, mediaType = 'movie'}: ReviewTabsProps) {
	const [tab, setTab] = useState<string | null>(null);
	const category = tab ?? (friends?.length || !users?.length ? 'Друзья' : 'Пользователи');
	const items = category === 'Друзья' ? friends : users;
	const {title, empty} = reviewLabels[mediaType];

	return (
		<CategoriesTab
			plain
			categories={['Друзья', 'Пользователи']}
			activeCategory={category}
			onChangeCategory={setTab}
		>
			{items?.length
				? (
					<ReviewsList
						key={category}
						items={items}
						category={category}
						title={title}
					/>
				)
				: <p>{category === 'Друзья' ? empty : 'Пока нет оценок и отзывов.'}</p>}
		</CategoriesTab>
	);
}
