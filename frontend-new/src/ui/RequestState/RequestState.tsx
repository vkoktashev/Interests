import {useBem} from 'application/hooks';
import {Button} from 'ui/form';
import Loader from 'ui/Loader/Loader';

import './RequestState.scss';

type TRequestStateProps =
    | {status: 'loading', message?: string,}
    | {status: 'empty', message: string,}
    | {status: 'error', message: string, onRetry?: () => void,};

export default function RequestState(props: TRequestStateProps) {
    const bem = useBem('request-state');

    return (
        <div
            className={bem.block()}
            role={props.status === 'error' ? 'alert' : props.status === 'empty' ? 'status' : undefined}
        >
            {props.status === 'loading' && <Loader />}
            {props.message && <p>{props.message}</p>}
            {props.status === 'error' && props.onRetry && (
                <Button type='button' size='sm' color='secondary' onClick={props.onRetry}>Повторить</Button>
            )}
        </div>
    );
}
