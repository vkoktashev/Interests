import {createSlice} from '@reduxjs/toolkit';
import type {PayloadAction} from '@reduxjs/toolkit';
import type {RootState} from './index';

const uiSlice = createSlice({
    name: 'ui',
    initialState: {
        sidebarIsOpen: window.screen.width > 540,
        sidebarIsCollapsed: window.screen.width < 1100,
        saveEpisodes: false,
    },
    reducers: {
        toggleSidebar(state) {
            state.sidebarIsOpen = !state.sidebarIsOpen;
        },
        collapseSidebar(state) {
            state.sidebarIsCollapsed = !state.sidebarIsCollapsed;
        },
        setSaveEpisodes(state, {payload: value}: PayloadAction<boolean>) {
            state.saveEpisodes = value;
        },
    },
});

export const {toggleSidebar, collapseSidebar, setSaveEpisodes} = uiSlice.actions;
export const getSidebarIsOpen = (state: RootState) => state.ui.sidebarIsOpen;
export const getSidebarIsCollapsed = (state: RootState) => state.ui.sidebarIsCollapsed;
export default uiSlice.reducer;
