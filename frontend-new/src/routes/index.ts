import type {RouteObject} from 'react-router';
import {
    ROUTE_ROOT,
    ROUTE_GAME,
    ROUTE_MOVIE,
    ROUTE_SETTINGS,
    ROUTE_RANDOMIZER,
    ROUTE_CALENDAR,
    ROUTE_FAQ,
    ROUTE_COMMUNITY_PICKS,
    ROUTE_EDITORIAL_COLLECTIONS,
    ROUTE_COLLECTION_CREATE,
    ROUTE_COLLECTION,
    ROUTE_COLLECTION_EDIT,
    ROUTE_UNWATCHED,
    ROUTE_EMAIL_CONFIRM,
    ROUTE_PASSWORD_CONFIRM,
    ROUTE_SEARCH,
    ROUTE_USER,
    ROUTE_SHOW,
    ROUTE_PERSON,
    ROUTE_SHOW_SEASON,
    ROUTE_SHOW_EPISODE,
    NOT_FOUND,
    routePaths,
} from 'routing/paths';
import HomePage from './HomePage';
import GamePage from './GamePage';
import MoviePage from './MoviePage';
import SettingsPage from './SettingsPage';
import RandomPage from './RandomPage/RandomPage';
import CalendarPage from './CalendarPage';
import UnwatchedPage from './UnwatchedPage';
import ConfirmPage from './ConfirmPage';
import ConfirmPasswordPage from './ConfirmPasswordPage';
import NotFoundPage from './NotFoundPage';
import SearchPage from './SearchPage';
import UserPage from './UserPage';
import ShowPage from './ShowPage';
import ShowEpisodePage from './ShowEpisodePage';
import ShowSeasonPage from './ShowSeasonPage';
import FAQPage from './FAQPage';
import CommunityPicksPage from './CommunityPicksPage';
import PersonPage from './PersonPage';
import CollectionCreatePage from './CollectionCreatePage';
import CollectionPage from './CollectionPage';
import CollectionEditPage from './CollectionEditPage';
import EditorialCollectionsPage from './EditorialCollectionsPage';

const routes: RouteObject[] = [
    {id: ROUTE_ROOT,
        path: routePaths[ROUTE_ROOT],
        Component: HomePage,
        handle: {title: __('Interests')}},
    {id: ROUTE_GAME,
        path: routePaths[ROUTE_GAME],
        Component: GamePage,
        handle: {title: __('Игра')}},
    {id: ROUTE_MOVIE,
        path: routePaths[ROUTE_MOVIE],
        Component: MoviePage,
        handle: {title: __('Фильм')}},
    {id: ROUTE_SETTINGS,
        path: routePaths[ROUTE_SETTINGS],
        Component: SettingsPage,
        handle: {title: __('Настройки'), waitForSession: true}},
    {id: ROUTE_RANDOMIZER,
        path: routePaths[ROUTE_RANDOMIZER],
        Component: RandomPage,
        handle: {title: __('Рандомайзер'), waitForSession: true}},
    {id: ROUTE_CALENDAR,
        path: routePaths[ROUTE_CALENDAR],
        Component: CalendarPage,
        handle: {title: __('Календарь')}},
    {id: ROUTE_FAQ,
        path: routePaths[ROUTE_FAQ],
        Component: FAQPage,
        handle: {title: __('FAQ')}},
    {id: ROUTE_COMMUNITY_PICKS,
        path: routePaths[ROUTE_COMMUNITY_PICKS],
        Component: CommunityPicksPage,
        handle: {title: __('Выбор пользователей Interests')}},
    {id: ROUTE_EDITORIAL_COLLECTIONS,
        path: routePaths[ROUTE_EDITORIAL_COLLECTIONS],
        Component: EditorialCollectionsPage,
        handle: {title: __('Подборки редакции')}},
    {id: ROUTE_COLLECTION_CREATE,
        path: routePaths[ROUTE_COLLECTION_CREATE],
        Component: CollectionCreatePage,
        handle: {title: __('Создание подборки'), waitForSession: true}},
    {id: ROUTE_COLLECTION,
        path: routePaths[ROUTE_COLLECTION],
        Component: CollectionPage,
        handle: {title: __('Подборка')}},
    {id: ROUTE_COLLECTION_EDIT,
        path: routePaths[ROUTE_COLLECTION_EDIT],
        Component: CollectionEditPage,
        handle: {title: __('Редактирование подборки'), waitForSession: true}},
    {id: ROUTE_UNWATCHED,
        path: routePaths[ROUTE_UNWATCHED],
        Component: UnwatchedPage,
        handle: {title: __('Непросмотренное'), waitForSession: true}},
    {id: ROUTE_EMAIL_CONFIRM,
        path: routePaths[ROUTE_EMAIL_CONFIRM],
        Component: ConfirmPage,
        handle: {title: __('Подтверждение почты')}},
    {id: ROUTE_PASSWORD_CONFIRM,
        path: routePaths[ROUTE_PASSWORD_CONFIRM],
        Component: ConfirmPasswordPage,
        handle: {title: __('Подтверждение пароля')}},
    {id: ROUTE_SEARCH,
        path: routePaths[ROUTE_SEARCH] + '/*',
        Component: SearchPage,
        handle: {title: __('Поиск')}},
    {id: ROUTE_USER,
        path: routePaths[ROUTE_USER],
        Component: UserPage,
        handle: {title: __('Пользователь')}},
    {id: ROUTE_SHOW,
        path: routePaths[ROUTE_SHOW],
        Component: ShowPage,
        handle: {title: __('Сериал')}},
    {id: ROUTE_PERSON,
        path: routePaths[ROUTE_PERSON],
        Component: PersonPage,
        handle: {title: __('Человек')}},
    {id: ROUTE_SHOW_SEASON,
        path: routePaths[ROUTE_SHOW_SEASON],
        Component: ShowSeasonPage,
        handle: {title: __('Сезон сериала')}},
    {id: ROUTE_SHOW_EPISODE,
        path: routePaths[ROUTE_SHOW_EPISODE],
        Component: ShowEpisodePage,
        handle: {title: __('Серия сериала')}},
    {id: NOT_FOUND,
        path: routePaths[NOT_FOUND],
        Component: NotFoundPage,
        handle: {title: __('404')}},
];

export default routes;
