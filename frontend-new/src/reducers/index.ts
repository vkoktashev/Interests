import {combineReducers} from '@reduxjs/toolkit';
import {appApi} from 'application/api';
import auth from './auth';
import dialogs from './dialogs';
import ui from './ui';

const rootReducer = combineReducers({
    auth,
    dialogs,
    ui,
    [appApi.reducerPath]: appApi.reducer,
});

export type RootState = ReturnType<typeof rootReducer>;
export default rootReducer;
