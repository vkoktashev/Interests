import {combineReducers} from '@reduxjs/toolkit';
import auth from './auth';
import dialogs from './dialogs';
import notifications from './notifications';
import ui from './ui';

const rootReducer = combineReducers({
    auth,
    dialogs,
    notifications,
    ui,
});

export type RootState = ReturnType<typeof rootReducer>;
export default rootReducer;
