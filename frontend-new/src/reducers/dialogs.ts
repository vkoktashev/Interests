import {createSlice} from '@reduxjs/toolkit';
import type {PayloadAction} from '@reduxjs/toolkit';
import type {ComponentType} from 'react';
import type {IModalProps} from 'ui/Modal/Modal';
import type {RootState} from './index';

interface Dialog {
    id: number,
    component: ComponentType<any>,
    props: IModalProps,
    isClosing: boolean,
}

const initialState: Dialog[] = [];

const dialogsSlice = createSlice({
    name: 'dialogs',
    initialState,
    reducers: {
        open(state, {payload}: PayloadAction<Dialog>) {
            const existing = state.find(dialog => dialog.component === payload.component && !dialog.isClosing);
            if (existing) {
                existing.props = payload.props;
            } else {
                state.push(payload);
            }
        },
        startModalClose(state, {payload: id}: PayloadAction<number>) {
            const dialog = state.find(item => item.id === id);
            if (dialog) {
                dialog.isClosing = true;
            }
        },
        finishModalClose(state, {payload: id}: PayloadAction<number>) {
            return state.filter(dialog => dialog.id !== id);
        },
    },
});

let nextId = 0;

export function openModal<P>(component: ComponentType<P>, props?: Partial<P>) {
    nextId += 1;
    return dialogsSlice.actions.open({
        id: nextId,
        component,
        props: props || {},
        isClosing: false,
    });
}

export const {startModalClose, finishModalClose} = dialogsSlice.actions;
export const getDialogs = (state: RootState) => state.dialogs;
export default dialogsSlice.reducer;
