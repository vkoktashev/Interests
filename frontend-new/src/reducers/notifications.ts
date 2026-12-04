import {createSlice} from '@reduxjs/toolkit';
import type {PayloadAction} from '@reduxjs/toolkit';
import type {ReactNode} from 'react';
import type {RootState} from './index';

type NotificationType = 'success' | 'info' | 'warning' | 'error';
type NotificationPosition = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';

export interface INotification {
    id: number,
    message: ReactNode,
    type: NotificationType,
    position: NotificationPosition,
    expiresAt: number | null,
}

const initialState: INotification[] = [];
let nextId = 0;

const notificationsSlice = createSlice({
    name: 'notifications',
    initialState,
    reducers: {
        showNotification: {
            prepare(
                message: ReactNode,
                type: NotificationType = 'success',
                {position = 'top-right', timeOut = 10000}: {position?: NotificationPosition, timeOut?: number,} = {},
            ) {
                nextId += 1;
                return {
                    payload: {
                        id: nextId,
                        message,
                        type,
                        position,
                        expiresAt: timeOut > 0 ? Date.now() + timeOut : null,
                    },
                };
            },
            reducer(state, {payload}: PayloadAction<INotification>) {
                state.push(payload);
            },
        },
        closeNotification(state, {payload: id}: PayloadAction<number>) {
            return state.filter(notification => notification.id !== id);
        },
    },
});

export const {showNotification, closeNotification} = notificationsSlice.actions;
export const getNotifications = (state: RootState) => state.notifications;
export default notificationsSlice.reducer;
