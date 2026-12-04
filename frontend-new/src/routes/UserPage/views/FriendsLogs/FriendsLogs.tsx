import * as React from 'react';
import useBem from '@steroidsjs/core/hooks/useBem';
import LogsBlock from '../LogsBlock';
import type {ILogFilters} from '../LogsBlock/LogsBlock';
import {useCallback, useRef, useState} from 'react';
import {useComponents} from '@steroidsjs/core/hooks';

interface IUserLogsProps {
    className?: string,
    userId: number,
}

function FriendsLogs(props: IUserLogsProps) {
    const bem = useBem('FriendsLogs');
    const {http} = useComponents();
    const [logs, setLogs] = useState<any>({count: 0, log: [], compact_feed: false});
    const requestIdRef = useRef(0);
    const requestUserLogs = useCallback(async (values: ILogFilters) => {
        const requestId = ++requestIdRef.current;
        const response = await http.get(`/users/user/friends_log/`, values);
        if (requestId === requestIdRef.current) {
            setLogs(response);
        }
    }, [http]);

    const onDeleteLog = useCallback(() => {

    }, []);


    return (
        <LogsBlock
            className={bem(bem.block(), props.className)}
            logs={logs}
            onDeleteLog={onDeleteLog}
            loadLogs={requestUserLogs}
            showUsername
        />
    );
}

export default FriendsLogs;
