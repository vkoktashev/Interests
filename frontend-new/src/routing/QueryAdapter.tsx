import {useLocation, useNavigate} from 'react-router';
import type {QueryParamAdapterComponent} from 'use-query-params';

const QueryAdapter: QueryParamAdapterComponent = ({children}) => {
    const location = useLocation();
    const navigate = useNavigate();
    const withSearch = (search: string) => ({
        pathname: location.pathname,
        hash: location.hash,
        search,
    });
    return children({
        location,
        push(next) {
            navigate(withSearch(next.search), {state: location.state});
        },
        replace(next) {
            navigate(withSearch(next.search), {
                replace: true,
                state: location.state,
            });
        },
    });
};

export default QueryAdapter;
