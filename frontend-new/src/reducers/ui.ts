import {createSlice} from '@reduxjs/toolkit';
import type {PayloadAction} from '@reduxjs/toolkit';

const uiSlice = createSlice({
    name: 'ui',
    initialState: {
        saveEpisodes: false,
    },
    reducers: {
        setSaveEpisodes(state, {payload: value}: PayloadAction<boolean>) {
            state.saveEpisodes = value;
        },
    },
});

export const {setSaveEpisodes} = uiSlice.actions;
export default uiSlice.reducer;
