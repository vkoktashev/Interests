import {useMemo} from 'react';

import SearchResultsList from './SearchResultsList';
import {mapUserToSearchResult} from './searchMappers';
import type {IUserSearchItem} from './searchTypes';

interface IUserCardsProps {
	users: IUserSearchItem[];
	hidden?: boolean;
}

export default function UserCards({users, hidden}: IUserCardsProps) {
	const results = useMemo(() => users.map(mapUserToSearchResult), [users]);

	return <SearchResultsList hidden={hidden} results={results} emptyText='Пользователи не найдены' compact />;
}
