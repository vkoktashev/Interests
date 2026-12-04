import {createSlice} from '@reduxjs/toolkit';
import type {PayloadAction} from '@reduxjs/toolkit';
import type {RootState} from './index';

export interface IAuthUser {
    id: number,
    username: string,
    gender: string,
    last_activity: string | null,
    backdrop_path: string | null,
    email: string,
    permissions: string[],
    is_staff: boolean,
    steam_account_region?: string,
}

interface AuthState {
    user: IAuthUser | null,
    isInitialized: boolean,
    initializeCounter: number,
}

const initialState: AuthState = {
    user: null,
    isInitialized: false,
    initializeCounter: 0,
};

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        reInit(state) {
            state.initializeCounter += 1;
        },
        setUser(state, action: PayloadAction<IAuthUser | null>) {
            state.user = action.payload;
            state.isInitialized = true;
        },
    },
});

export const {reInit, setUser} = authSlice.actions;
export const getUser = (state: RootState) => state.auth.user;
export const getInitializeCounter = (state: RootState) => state.auth.initializeCounter;
export const isInitialized = (state: RootState) => state.auth.isInitialized;
export default authSlice.reducer;
