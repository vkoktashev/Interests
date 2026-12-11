import {useEffect} from 'react';
import {LuChevronDown} from 'react-icons/lu';
import {Link, useLocation} from 'react-router';

import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_CALENDAR, ROUTE_COLLECTION_CREATE, ROUTE_SEARCH, ROUTE_SETTINGS, ROUTE_UNWATCHED} from 'routing/paths';

import './faq-page.scss';

const FAQ_TOPICS = [
	{
		id: 'search',
		title: 'Поиск',
		questions: [
			{
				title: 'Когда нужен полный поиск?',
				answer: (
					<>
						Подсказки в шапке показывают совпадения из локальной базы Interests.
						Кнопка «Полный поиск» открывает вкладку «Все» с результатами из IGDB и TMDB.
						Заголовок группы подсказок ведёт сразу в её вкладку.
					</>
				),
			},
			{
				title: 'Где найти фильтры поиска?',
				answer: (
					<>
						Откройте <Link to={getRouteHref(ROUTE_SEARCH)}>полный поиск</Link> и выберите вкладку
						{' '}«Игры», «Фильмы» или «Сериалы». Фильтры находятся прямо под вкладками.
						У игр можно выбрать типы и платформы. Для фильмов и сериалов по запросу доступен год,
						а жанр, язык, оценка и сортировка доступны при подборе без названия.
					</>
				),
			},
		],
	},
	{
		id: 'lists',
		title: 'Списки и прогресс',
		questions: [
			{
				title: 'Как добавить фильм, сериал или игру в свой список?',
				answer: (
					<>
						Войдите в аккаунт и откройте страницу тайтла. Выберите статус, например «Буду смотреть»
						или «Буду играть». Тайтл появится в соответствующей вкладке профиля. Статус можно
						поменять позже на той же странице.
					</>
				),
			},
			{
				title: 'Где отмечать просмотренные серии и время в играх?',
				answer: (
					<>
						Отмечайте серии на странице сезона или в разделе{' '}
						<Link to={getRouteHref(ROUTE_UNWATCHED)}>«Непросмотренные серии»</Link>.
						Чтобы записать время в игре, выберите статус на её странице и заполните поле
						«Время прохождения (часы)» в разделе «Отзыв».
					</>
				),
			},
			{
				title: 'Как посмотреть свои списки и статистику?',
				answer: (
					<>
						В профиле откройте вкладку «Игры», «Фильмы» или «Сериалы». Список можно показать
						плитками или таблицей, отфильтровать по статусу и отсортировать.
						Сводные данные находятся во вкладке «Статистика».
					</>
				),
			},
		],
	},
	{
		id: 'calendar',
		title: 'Календарь и уведомления',
		questions: [
			{
				title: 'Какие релизы показывает календарь?',
				answer: (
					<>
						В <Link to={getRouteHref(ROUTE_CALENDAR)}>календаре</Link> есть два режима.
						{' '}«Мои релизы» показывает ближайшие релизы игр, фильмов и сериалов из ваших списков.
						{' '}«Все релизы сайта» открывает общий календарь Interests, который доступен без аккаунта.
					</>
				),
			},
			{
				title: 'Почему у игры указан только год или квартал?',
				answer: (
					<>
						Interests показывает дату с той точностью, которая указана в каталоге.
						Если студия объявила только период выхода, в календаре и карточке игры будет
						указан месяц, квартал или год.
					</>
				),
			},
			{
				title: 'Где включить уведомления о релизах?',
				answer: (
					<>
						Откройте <Link to={getRouteHref(ROUTE_SETTINGS)}>настройки</Link> и выберите,
						о каких событиях получать письма, в разделе «Уведомления о релизах».
						Если в настройках доступен Telegram,
						подключите его в разделе «Связанные аккаунты» и выберите как канал уведомлений.
					</>
				),
			},
		],
	},
	{
		id: 'community',
		title: 'Друзья и подборки',
		questions: [
			{
				title: 'Где посмотреть, что понравилось друзьям?',
				answer: (
					<>
						Подпишитесь на человека из его профиля. Список подписок доступен во вкладке «Друзья»
						в вашем профиле, а оценки и отзывы друзей можно посмотреть на страницах игр,
						фильмов и сериалов.
					</>
				),
			},
			{
				title: 'Как собрать подборку на свою тему?',
				answer: (
					<>
						Откройте <Link to={getRouteHref(ROUTE_COLLECTION_CREATE)}>«Создать подборку»</Link>,
						добавьте игры, фильмы или сериалы и расставьте их в нужном порядке.
						К каждому тайтлу можно добавить комментарий, а саму подборку сделать публичной
						или приватной.
					</>
				),
			},
		],
	},
];

function FAQPage() {
	const bem = useBem('faq-page');
	const {hash, key} = useLocation();

	useEffect(() => {
		const topic = FAQ_TOPICS.find(({id}) => hash === `#${id}`);
		if (topic) {
			const section = document.getElementById(topic.id);
			section?.focus({preventScroll: true});
			section?.scrollIntoView({block: 'start'});
		}
	}, [hash, key]);

	return (
		<main className={bem.block()}>
			<header className={bem.element('header')}>
				<h1 className={bem.element('title')}>Справка Interests</h1>
			</header>

			<div className={bem.element('layout')}>
				<nav className={bem.element('nav')} aria-label='Темы справки'>
					<h2 className={bem.element('nav-title')}>На этой странице</h2>
					<ul>
						{FAQ_TOPICS.map(topic => (
							<li key={topic.id}>
								<Link to={{hash: `#${topic.id}`}}>{topic.title}</Link>
							</li>
						))}
					</ul>
				</nav>

				<div className={bem.element('topics')}>
					{FAQ_TOPICS.map(topic => (
						<section
							key={topic.id}
							id={topic.id}
							className={bem.element('topic')}
							aria-labelledby={`${topic.id}-title`}
							tabIndex={-1}
						>
							<h2 className={bem.element('topic-title')} id={`${topic.id}-title`}>{topic.title}</h2>
							{topic.questions.map(({title, answer}, index) => (
								<details key={title} className={bem.element('item')} open={topic === FAQ_TOPICS[0] && index === 0}>
									<summary className={bem.element('question')}>
										{title}
										<LuChevronDown className={bem.element('chevron')} aria-hidden='true' />
									</summary>
									<p className={bem.element('answer')}>{answer}</p>
								</details>
							))}
						</section>
					))}
				</div>
			</div>
		</main>
	);
}

export default FAQPage;
