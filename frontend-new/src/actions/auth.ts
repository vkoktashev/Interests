import type {AppThunk} from 'application/store';
import {reInit, setUser} from 'reducers/auth';

export const login = (accessToken: string, refreshToken?: string): AppThunk => (dispatch, _getState, {http}) => {
    http.onLogin({
        accessToken,
        refreshToken,
    });
    dispatch(reInit());
};

export const logout = (): AppThunk => (dispatch, _getState, {http}) => {
    http.onLogout();
    dispatch(setUser(null));
};
