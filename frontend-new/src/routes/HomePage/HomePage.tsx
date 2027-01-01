import {LuArrowRight, LuCompass, LuLibrary, LuListChecks} from 'react-icons/lu';
import {Link} from 'react-router';

import {useBem, useDispatch, useSelector} from 'application/hooks';
import {openModal} from 'reducers/dialogs';
import LoginForm from '../../modals/LoginForm';
import {getUser} from 'reducers/auth';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_FAQ, ROUTE_SEARCH, ROUTE_USER} from 'routing/paths';
import UpcomingReleasesCard from './views/UpcomingReleasesCard/UpcomingReleasesCard';
import UnwatchedCard from './views/UnwatchedCard/UnwatchedCard';
import PlanRemindersBlock from './views/PlanRemindersBlock/PlanRemindersBlock';
import TrendingBlock from './views/TrendingBlock/TrendingBlock';
import CommunityPicksBlock from './views/CommunityPicksBlock/CommunityPicksBlock';
import SystemCollectionsBlock from './views/SystemCollectionsBlock/SystemCollectionsBlock';
import './home-page.scss';

const GUIDE_ITEMS = [
	{
		Icon: LuLibrary,
		title: 'Собирайте списки',
		text: 'Добавляйте фильмы, сериалы и игры в планы или сразу отмечайте, что уже посмотрели и прошли.',
	},
	{
		Icon: LuListChecks,
		title: 'Отмечайте прогресс',
		text: 'Учитывайте время в играх и отмечайте просмотренные серии. Ставьте оценки и оставляйте отзывы.',
	},
	{
		Icon: LuCompass,
		title: 'Выбирайте, что дальше',
		text: 'Сверяйтесь с календарём релизов и смотрите, что понравилось друзьям.',
	},
];

/**
 * Основная страница приложения
 */
export function HomePage() {
	const bem = useBem('home-page');
	const dispatch = useDispatch();

	const user = useSelector(getUser);
	const loggedIn = !!user?.id;

	return (
		<div className={bem.block()}>
			<section className={bem.element('hero')}>
				<div>
					<h1 className={bem.element('title')}>Персональная медиатека</h1>
					<p className={bem.element('subtitle')}>
						Сохраняйте фильмы, сериалы и игры на потом, отмечайте прогресс и следите за релизами.
					</p>
					<div className={bem.element('hero-actions')}>
						<Link to={getRouteHref(ROUTE_SEARCH)} className={bem.element('hero-action', {primary: true})}>
							Открыть поиск <LuArrowRight aria-hidden='true' />
						</Link>
						{loggedIn ? (
							<Link to={getRouteHref(ROUTE_USER, {userId: user.id})} className={bem.element('hero-action')}>
								Мои списки
							</Link>
						) : (
							<button type='button' className={bem.element('hero-action')} onClick={() => dispatch(openModal(LoginForm, {}))}>
								Войти
							</button>
						)}
					</div>
					{loggedIn && <UnwatchedCard />}
				</div>
				<UpcomingReleasesCard loggedIn={loggedIn} />
			</section>

			{loggedIn && <PlanRemindersBlock />}
			<SystemCollectionsBlock />
			<TrendingBlock />
			<CommunityPicksBlock />

			<section className={bem.element('section', {guide: true})} aria-labelledby='home-guide-title'>
				<header className={bem.element('section-head')}>
					<h2 className={bem.element('section-title')} id='home-guide-title'>Как устроен Interests</h2>
					<Link className={bem.element('section-link')} to={getRouteHref(ROUTE_FAQ)}>
						Открыть справку <LuArrowRight aria-hidden='true' />
					</Link>
				</header>
				<ul className={bem.element('guide-list')}>
					{GUIDE_ITEMS.map(({Icon, title, text}) => (
						<li key={title} className={bem.element('guide-item')}>
							<span className={bem.element('guide-icon')} aria-hidden='true'><Icon /></span>
							<div>
								<h3>{title}</h3>
								<p>{text}</p>
							</div>
						</li>
					))}
				</ul>
			</section>
		</div>
	);
}

export default HomePage;
