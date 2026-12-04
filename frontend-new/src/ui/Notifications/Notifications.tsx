import React, {useEffect, useState} from 'react';
import {useBem, useDispatch, useSelector} from 'application/hooks';
import {closeNotification, getNotifications} from 'reducers/notifications';
import type {INotification} from 'reducers/notifications';
import Icon from 'ui/Icon';

function Toast({id, type, message, expiresAt}: INotification) {
    const bem = useBem('AlertView');
    const itemBem = useBem('NotificationsItemView');
    const dispatch = useDispatch();
    const [closing, setClosing] = useState(false);

    useEffect(() => {
        if (closing) {
            const timer = setTimeout(() => dispatch(closeNotification(id)), 200);
            return () => clearTimeout(timer);
        }
        return undefined;
    }, [closing, dispatch, id]);

    useEffect(() => {
        if (expiresAt == null || closing) {
            return undefined;
        }
        const timer = setTimeout(() => setClosing(true), Math.max(0, expiresAt - Date.now()));
        return () => clearTimeout(timer);
    }, [closing, expiresAt]);

    return (
        <div className={itemBem.block({closing})}>
            <div className={bem.block({[type]: true})}>
                <Icon
                    className={bem.element('icon')}
                    name={type + '_24x24'}
                />
                <div
                    className={bem.element('text-block')}
                    role={type === 'error' ? 'alert' : 'status'}
                >
                    <div className={bem.element('message')}>{message}</div>
                </div>
                <Icon
                    className={bem.element('icon-close')}
                    name='circle_cross_16x16'
                    onClick={() => setClosing(true)}
                />
            </div>
        </div>
    );
}

export default function Notifications() {
    const bem = useBem('NotificationsView');
    const notifications = useSelector(getNotifications);
    const positions = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

    return (
        <>
            {positions.map(position => {
                const items = notifications.filter(notification => notification.position === position);
                return items.length > 0 && (
                    <div
                        className={bem.block({[position]: true})}
                        key={position}
                    >
                        {items.map(item => (
                            <Toast
                                key={item.id}
                                {...item}
                            />
                        ))}
                    </div>
                );
            })}
        </>
    );
}
