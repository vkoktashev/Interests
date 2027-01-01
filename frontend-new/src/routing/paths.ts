export const ROUTE_ROOT = 'root';
export const ROUTE_USER = 'user';
export const ROUTE_SEARCH = 'search';
export const ROUTE_GAME = 'game';
export const ROUTE_MOVIE = 'movie';
export const ROUTE_SHOW = 'show';
export const ROUTE_STUDIO = 'studio';
export const ROUTE_PERSON = 'person';
export const ROUTE_SHOW_SEASON = 'show_season';
export const ROUTE_SHOW_EPISODE = 'show_episode';
export const ROUTE_UNWATCHED = 'unwatched';
export const ROUTE_RANDOMIZER = 'randomizer';
export const ROUTE_SETTINGS = 'settings';
export const ROUTE_CALENDAR = 'calendar';
export const ROUTE_FAQ = 'faq';
export const ROUTE_TRENDING = 'trending';
export const ROUTE_COMMUNITY_PICKS = 'community_picks';
export const ROUTE_EDITORIAL_COLLECTIONS = 'editorial_collections';
export const ROUTE_COLLECTION_CREATE = 'collection_create';
export const ROUTE_COLLECTION = 'collection';
export const ROUTE_COLLECTION_EDIT = 'collection_edit';
export const ROUTE_EMAIL_CONFIRM = 'email_confirm';
export const ROUTE_PASSWORD_CONFIRM = 'password_confirm';
export const NOT_FOUND = 'not_found';

export const routePaths = {
    [ROUTE_ROOT]: '/',
    [ROUTE_GAME]: '/game/:gameId',
    [ROUTE_MOVIE]: '/movie/:movieId',
    [ROUTE_SETTINGS]: '/settings',
    [ROUTE_RANDOMIZER]: '/random',
    [ROUTE_CALENDAR]: '/calendar',
    [ROUTE_FAQ]: '/faq',
    [ROUTE_TRENDING]: '/trending',
    [ROUTE_COMMUNITY_PICKS]: '/community-picks',
    [ROUTE_EDITORIAL_COLLECTIONS]: '/editorial-collections',
    [ROUTE_COLLECTION_CREATE]: '/collections/create',
    [ROUTE_COLLECTION]: '/collections/:collectionId',
    [ROUTE_COLLECTION_EDIT]: '/collections/:collectionId/edit',
    [ROUTE_UNWATCHED]: '/unwatched',
    [ROUTE_EMAIL_CONFIRM]: '/confirm/',
    [ROUTE_PASSWORD_CONFIRM]: '/confirm_password/',
    [ROUTE_SEARCH]: '/search',
    [ROUTE_USER]: '/user/:userId',
    [ROUTE_SHOW]: '/show/:showId',
    [ROUTE_STUDIO]: '/studio/:studioId',
    [ROUTE_PERSON]: '/person/:personId',
    [ROUTE_SHOW_SEASON]: '/show/:showId/season/:showSeasonId',
    [ROUTE_SHOW_EPISODE]: '/show/:showId/season/:showSeasonId/episode/:showEpisodeId',
    [NOT_FOUND]: '*',
} as const;
