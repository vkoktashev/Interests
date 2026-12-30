import {createSlice} from '@reduxjs/toolkit';
import type {PayloadAction} from '@reduxjs/toolkit';
import type {RootState} from './index';

export interface IAuthUser {
    id: number,
    username: string,
    gender: 'male' | 'female',
    last_activity: string | null,
    backdrop_path: string | null,
    email: string,
    permissions: string[],
    is_staff: boolean,
    can_manage_system_collections: boolean,
    steam_account_region?: string,
}

interface AuthState {
    user: IAuthUser | null,
    initialization: 'loading' | 'ready' | 'error',
    initializeCounter: number,
}

const initialState: AuthState = {
    user: null,
    initialization: 'loading',
    initializeCounter: 0,
};

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        reInit(state) {
            state.user = null;
            state.initialization = 'loading';
            state.initializeCounter += 1;
        },
        setUser(state, action: PayloadAction<IAuthUser | null>) {
            state.user = action.payload;
            state.initialization = 'ready';
        },
        setPersonalBackground(state, action: PayloadAction<string | null>) {
            if (state.user) {
                state.user.backdrop_path = action.payload;
            }
        },
        failInitialization(state) {
            state.initialization = 'error';
        },
    },
});

export const {failInitialization, reInit, setUser, setPersonalBackground} = authSlice.actions;
export const getUser = (state: RootState) => state.auth.user;
export const getInitializeCounter = (state: RootState) => state.auth.initializeCounter;
export const getInitialization = (state: RootState) => state.auth.initialization;
export default authSlice.reducer;
