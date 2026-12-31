import {appApi} from 'application/api';

export type StudioRole = 'all' | 'developed' | 'published';

interface StudioQuery {
    id: string,
    role: StudioRole,
    mine: boolean,
    gamesOnly: boolean,
    page: number,
}

interface Studio {
    name: string,
    description: string,
    logo: string,
    founded: string,
    parent: string,
    counts: Record<StudioRole, number>,
    page_size: number,
    games: {
        id: number,
        slug: string,
        name: string,
        poster: string,
        year: string,
        rating: number | null,
        developed: boolean,
        published: boolean,
        user_status?: string,
        user_score?: number,
    }[],
}

export const {useStudioQuery} = appApi.injectEndpoints({
    endpoints: build => ({
        studio: build.query<Studio, StudioQuery>({
            query: ({id, role, mine, gamesOnly, page}) => ({
                url: `/games/studio/${encodeURIComponent(id)}/`,
                params: {
                    role,
                    page,
                    games_only: Number(gamesOnly),
                    mine: Number(mine)
                },
            }),
            providesTags: ['SearchCatalog'],
        }),
    }),
});
