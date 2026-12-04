import {appApi} from 'application/api';
import type {IOption} from 'ui/form/DropDownField/DropDownField';

import {RANDOM_CATEGORIES} from './randomizer';
import type {TRandomCandidate, TRandomCategory} from './randomizer';

type TGenreCatalog = Record<TRandomCategory, IOption<number>[]>;

const randomizerApi = appApi.injectEndpoints({
    endpoints: build => ({
        randomGenres: build.query<TGenreCatalog | null, void>({
            query: () => ({url: '/users/user/random_genres/'}),
            transformResponse: (response: TGenreCatalog | null) =>
                RANDOM_CATEGORIES.every(({id}) => Array.isArray(response?.[id])) ? response : null,
        }),
        randomPartners: build.query<IOption<number>[], string>({
            query: query => ({url: '/users/user/random_partners/', params: {query}}),
            providesTags: ['RandomPartners'],
        }),
        // Each submit explicitly draws a new result, even if the filters are unchanged.
        randomDraw: build.mutation<TRandomCandidate[], Record<string, unknown>>({
            query: params => ({url: '/users/user/random/', params}),
        }),
    }),
});

export const {useRandomGenresQuery, useLazyRandomPartnersQuery, useRandomDrawMutation} = randomizerApi;
