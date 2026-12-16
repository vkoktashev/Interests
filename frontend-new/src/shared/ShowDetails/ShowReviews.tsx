import {useBem, useDispatch, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {openModal} from 'reducers/dialogs';
import {ROUTE_SHOW} from 'routing/paths';
import {Link} from 'ui/Link';
import {Button, TextField} from 'ui/form';
import LoadingOverlay from 'ui/LoadingOverlay/LoadingOverlay';
import LoginForm from '../../modals/LoginForm';
import Rating from '../Rating';
import MediaReviews from '../MediaDetails/MediaReviews';
import type {MediaReviewInfo} from '../MediaDetails/MediaReview';
import './show-reviews.scss';

interface ShowReviewsProps {
	isEpisode?: boolean;
	showId: string;
	loading: boolean;
	canReview: boolean;
	friends?: MediaReviewInfo[];
	users?: MediaReviewInfo[];
	score: number;
	onScore: (score: number) => void;
	review: string;
	onReview: (value: string) => void;
	disabled: boolean;
}

export default function ShowReviews({
	isEpisode = false, showId, loading, canReview, friends, users, score, onScore, review, onReview, disabled,
}: ShowReviewsProps) {
	const bem = useBem('show-feedback');
	const user = useSelector(getUser);
	const dispatch = useDispatch();
	const formatReviews = (items?: MediaReviewInfo[]) => isEpisode
		? items?.map(item => ({...item, status: item.status || 'Просмотрено'}))
		: items;

	if (!user) {
		return (
			<div className={bem.element('login')}>
				<p>{isEpisode
					? 'Войдите, чтобы отметить просмотр, оценить серию и оставить отзыв.'
					: 'Войдите, чтобы отмечать просмотренные серии, оценить сезон и оставить отзыв.'}</p>
				<Button onClick={() => dispatch(openModal(LoginForm))}>Войти</Button>
			</div>
		);
	}

	return (
		<LoadingOverlay active={loading} spinner text='Загрузка…'>
			<div className={bem.element('reviews')}>
				<section>
					<h2>Моя оценка и отзыв</h2>
					{canReview ? (
						<>
							<div className={bem.element('rating-row')}>
								<Rating
									withEye={isEpisode}
									readonly={disabled}
									initialRating={score}
									onChange={onScore}
									className={bem.element('rating')}
								/>
								<span aria-live='polite'>
									{score > 0 ? `${score} / 10` : !isEpisode ? 'Без оценки' : score === 0 ? 'Просмотрено' : 'Не просмотрено'}
								</span>
							</div>
							<div className={bem.element('editor')}>
								<TextField
									value={review}
									inputProps={{'aria-label': isEpisode ? 'Мой отзыв о серии' : 'Мой отзыв о сезоне'}}
									placeholder={isEpisode ? 'Что вам запомнилось в этой серии?' : 'Что вам запомнилось в этом сезоне?'}
									disabled={disabled}
									onChange={onReview}
								/>
							</div>
						</>
					) : !loading && (
						<p className={bem.element('hint')}>
							Чтобы оценить {isEpisode ? 'серию' : 'сезон'} и оставить отзыв, выберите статус на{' '}
							<Link toRoute={ROUTE_SHOW} toRouteParams={{showId}}>странице сериала</Link>.
						</p>
					)}
				</section>
				<section aria-label='Оценки и отзывы'>
					<MediaReviews
						mediaType={isEpisode ? 'episode' : 'season'}
						friends={formatReviews(friends)}
						users={formatReviews(users)}
					/>
				</section>
			</div>
		</LoadingOverlay>
	);
}
