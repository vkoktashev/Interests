import {appApi} from 'application/api';

export interface ISettingsValues {
    email: string,
    gender: string,
    privacy: string,
    steam_account_region: string,
    notify_by_email: boolean,
    notify_by_telegram: boolean,
    receive_games_releases: boolean,
    receive_movies_releases: boolean,
    receive_movies_digital_releases: boolean,
    receive_episodes_releases: boolean,
    receive_people_releases: boolean,
    receive_show_status_changes: boolean,
    use_image_proxy: boolean,
    compact_feed: boolean,
    background_mode: 'none' | 'activity' | 'manual',
    backdrop_path?: string | null,
}

export interface ITelegramLinkStatus {
    is_available: boolean,
    is_linked: boolean,
    telegram_username: string | null,
}

interface IGoogleLinkStatus {
    is_linked: boolean,
    google_email?: string,
}

const settingsApi = appApi.injectEndpoints({
    endpoints: build => ({
        settings: build.query<ISettingsValues, void>({
            query: () => ({url: '/users/user/user_settings/'}),
            providesTags: ['Settings'],
        }),
        updateSettings: build.mutation<ISettingsValues, ISettingsValues>({
            query: ({backdrop_path: _backdrop, ...values}) => ({url: '/users/user/user_settings/', method: 'PATCH', body: values}),
            invalidatesTags: (_result, error) => error ? [] : [
                'Settings', 'GamePrices', 'UserProfile', 'UserFeed', 'FriendsFeed', 'ProfileList', 'RandomPartners',
            ],
        }),
        setProfileBackground: build.mutation<ISettingsValues, {type: 'game' | 'movie' | 'show' | 'screenshot', object_id: number}>({
            query: source => ({
                url: '/users/user/user_settings/',
                method: 'PATCH',
                body: {background_source: source},
            }),
            invalidatesTags: (_result, error) => error ? [] : ['Settings', 'UserProfile'],
        }),
        updateCompactFeed: build.mutation<ISettingsValues, boolean>({
            query: compact => ({
                url: '/users/user/user_settings/',
                method: 'PATCH',
                body: {compact_feed: compact},
            }),
            invalidatesTags: (_result, error) => error ? [] : ['Settings', 'UserFeed', 'FriendsFeed'],
        }),
        googleLinkStatus: build.query<IGoogleLinkStatus, void>({
            query: () => ({url: '/users/auth/google_link_status/'}),
            providesTags: ['GoogleLink'],
        }),
        unlinkGoogle: build.mutation<unknown, void>({
            query: () => ({url: '/users/auth/google_unlink/', method: 'DELETE'}),
            invalidatesTags: (_result, error) => error ? [] : ['GoogleLink'],
        }),
        telegramLinkStatus: build.query<ITelegramLinkStatus, void>({
            query: () => ({url: '/users/auth/telegram_link_status/'}),
            providesTags: ['TelegramLink'],
        }),
        unlinkTelegram: build.mutation<unknown, void>({
            query: () => ({url: '/users/auth/telegram_unlink/', method: 'DELETE'}),
            invalidatesTags: (_result, error) => error ? [] : ['TelegramLink'],
        }),
    }),
});

export const {
    useSettingsQuery,
    useUpdateSettingsMutation,
    useUpdateCompactFeedMutation,
    useSetProfileBackgroundMutation,
    useGoogleLinkStatusQuery,
    useUnlinkGoogleMutation,
    useTelegramLinkStatusQuery,
    useUnlinkTelegramMutation,
} = settingsApi;
